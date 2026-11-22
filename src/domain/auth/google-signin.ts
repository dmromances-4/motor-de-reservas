import { prisma } from "@/lib/prisma";
import { securityLog } from "@/lib/security-log";
import { awardSignupBonus } from "@/domain/marketplace/loyalty-service";
import {
  acceptInvitationForUser,
  findInvitationByToken,
} from "@/domain/team/team-service";
import type { OAuthIntent } from "./oauth-intent";
import { findUserByEmail } from "./session-user";
import { legalAcceptanceData } from "./legal-acceptance";
import { normalizeEmail } from "./tokens";
import type { GoogleSignInError } from "./google-signin-messages";

export { GOOGLE_ERROR_MESSAGES, type GoogleSignInError } from "./google-signin-messages";

/**
 * Resuelve un inicio de sesión con Google contra nuestra base de datos:
 *  1. Cuenta Google ya vinculada → ese usuario.
 *  2. Vinculación desde la cuenta (intent.linkUserId) → vincula al usuario con sesión.
 *  3. Usuario existente con el mismo email (verificado por Google) → vincula sin duplicar.
 *  4. Usuario nuevo → DINER en zona comensal, STAFF sin local en zona staff
 *     (o STAFF con el local de la invitación).
 */

export type GoogleProfileInput = {
  providerAccountId: string;
  email: string | null | undefined;
  emailVerified: boolean;
  name: string | null | undefined;
  image: string | null | undefined;
};

export type GoogleSignInResult =
  | { ok: true; userId: string; created: boolean; linked: boolean }
  | { ok: false; error: GoogleSignInError };

export function generateReferralCode(email: string): string {
  return `REF-${email.split("@")[0].replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase()}${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

async function linkAccount(userId: string, profile: GoogleProfileInput, email: string) {
  await prisma.account.create({
    data: {
      userId,
      type: "oidc",
      provider: "google",
      providerAccountId: profile.providerAccountId,
      email,
    },
  });
}

export async function resolveGoogleSignIn(
  profile: GoogleProfileInput,
  intent: OAuthIntent | null,
): Promise<GoogleSignInResult> {
  const zone = intent?.zone ?? "staff";
  if (!profile.email || !profile.emailVerified) {
    securityLog("google.rejected", { email: profile.email, detail: "unverified" });
    return { ok: false, error: "google_unverified" };
  }
  const email = normalizeEmail(profile.email);

  const existingAccount = await prisma.account.findUnique({
    where: {
      provider_providerAccountId: {
        provider: "google",
        providerAccountId: profile.providerAccountId,
      },
    },
    select: { userId: true },
  });

  // --- Vinculación explícita desde "Mi cuenta" -----------------------------
  if (intent?.linkUserId) {
    if (existingAccount) {
      if (existingAccount.userId !== intent.linkUserId) {
        securityLog("google.rejected", { userId: intent.linkUserId, email, detail: "in_use" });
        return { ok: false, error: "google_in_use" };
      }
      return { ok: true, userId: existingAccount.userId, created: false, linked: false };
    }
    const user = await prisma.user.findUnique({
      where: { id: intent.linkUserId },
      select: { id: true, accounts: { where: { provider: "google" }, select: { id: true } } },
    });
    if (!user) return { ok: false, error: "link_session" };
    if (user.accounts.length > 0) return { ok: false, error: "google_already_linked" };
    const emailOwner = await findUserByEmail(email);
    if (emailOwner && emailOwner.id !== user.id) {
      // Ese Gmail es el email de otra cuenta: no lo enlazamos a esta.
      securityLog("google.rejected", { userId: user.id, email, detail: "email_owned_by_other" });
      return { ok: false, error: "google_in_use" };
    }
    await linkAccount(user.id, profile, email);
    securityLog("google.linked", { userId: user.id, email, detail: "from_account" });
    return { ok: true, userId: user.id, created: false, linked: true };
  }

  // --- Invitación de equipo: validar antes de crear nada --------------------
  let invitationEmail: string | null = null;
  if (intent?.inviteToken) {
    const lookup = await findInvitationByToken(intent.inviteToken);
    if (!lookup.ok) return { ok: false, error: "invite_invalid" };
    invitationEmail = lookup.invitation.email;
  }

  let userId: string;
  let created = false;
  let linked = false;

  if (existingAccount) {
    userId = existingAccount.userId;
  } else {
    const byEmail = await findUserByEmail(email);
    if (byEmail) {
      await linkAccount(byEmail.id, profile, email);
      if (!byEmail.emailVerified) {
        // El alta con contraseña no verifica el email: quien creó esta cuenta
        // pudo usar un email ajeno. Google acaba de demostrar quién es el dueño
        // real, así que anulamos la contraseña previa y cerramos las demás
        // sesiones (passwordChangedAt). El dueño puede crear una nueva desde
        // "Mi cuenta" o con "¿Has olvidado tu contraseña?".
        const now = new Date();
        await prisma.user.update({
          where: { id: byEmail.id },
          data: { emailVerified: now, passwordHash: null, passwordChangedAt: now },
        });
        securityLog("google.password_revoked", { userId: byEmail.id, email, detail: "unverified_email_link" });
      }
      userId = byEmail.id;
      linked = true;
      securityLog("google.linked", { userId, email, detail: "by_verified_email" });
    } else {
      const accountType = invitationEmail || zone === "staff" ? "STAFF" : "DINER";
      const name = profile.name?.trim() || email.split("@")[0];
      const user = await prisma.user.create({
        data: {
          email,
          name: name.slice(0, 100),
          image: profile.image ?? null,
          passwordHash: null,
          emailVerified: new Date(),
          accountType,
          referralCode: accountType === "DINER" ? generateReferralCode(email) : null,
          // Alta de restaurante desde /signup: casilla de condiciones marcada.
          ...(accountType === "STAFF" && intent?.legalAccepted ? legalAcceptanceData() : {}),
          accounts: {
            create: {
              type: "oidc",
              provider: "google",
              providerAccountId: profile.providerAccountId,
              email,
            },
          },
        },
      });
      if (accountType === "DINER") {
        await awardSignupBonus(user.id).catch((e) =>
          console.error("[google-signin] no se pudo dar el bono de alta", e),
        );
      }
      userId = user.id;
      created = true;
    }
  }

  if (intent?.inviteToken) {
    const accepted = await acceptInvitationForUser({ token: intent.inviteToken, userId });
    if (!accepted.ok) {
      const error: GoogleSignInError =
        accepted.error === "EMAIL_MISMATCH"
          ? "invite_email_mismatch"
          : accepted.error === "DINER_ACCOUNT"
            ? "invite_diner"
            : "invite_invalid";
      // Si acabamos de crear la cuenta solo para esta invitación, la deshacemos.
      if (created) await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
      return { ok: false, error };
    }
  }

  securityLog("google.login", {
    userId,
    email,
    detail: created ? "new_user" : linked ? "linked" : undefined,
  });
  return { ok: true, userId, created, linked };
}
