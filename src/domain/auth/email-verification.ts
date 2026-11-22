import { prisma } from "@/lib/prisma";
import { appBaseUrl } from "@/lib/google";
import { rateLimit } from "@/lib/rate-limit";
import { securityLog } from "@/lib/security-log";
import { sendAccountEmail } from "@/domain/notifications/service";
import { renderEmailVerificationEmail } from "./emails";
import { generateToken, hashToken } from "./tokens";

/**
 * Verificación del email en el alta con contraseña (staff y comensal).
 *
 * Mismo patrón que la recuperación de contraseña: token aleatorio de un solo
 * uso, en la base solo su hash SHA-256, caducidad de 24 h. Google y las
 * invitaciones de equipo ya marcan `User.emailVerified` por su cuenta.
 *
 * Mientras no está verificado se muestra un aviso en el panel y en la cuenta,
 * y en el panel se bloquean las acciones sensibles (invitar al equipo y lanzar
 * campañas). Las cuentas antiguas sin verificar no se bloquean al entrar: ven
 * el mismo aviso y el mismo bloqueo de esas acciones.
 */

export const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

/** Reenvío: 1 por minuto y 5 por hora por usuario; 20 por hora por IP. */
export const RESEND_COOLDOWN = { limit: 1, windowMs: 60 * 1000 };
export const RESEND_USER_LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 };
export const RESEND_IP_LIMIT = { limit: 20, windowMs: 60 * 60 * 1000 };
const VERIFY_SUBMIT_LIMIT = { limit: 20, windowMs: 15 * 60 * 1000 };

export const EMAIL_NOT_VERIFIED_MESSAGE =
  "Confirma tu email para poder hacer esto: pulsa «Reenviar email» en el aviso de arriba y abre el enlace que te llegará.";

export function buildVerifyEmailUrl(token: string, baseUrl = appBaseUrl()): string {
  return `${baseUrl.replace(/\/$/, "")}/verify-email?token=${encodeURIComponent(token)}`;
}

/** Acciones que exigen email verificado. */
export type VerifiedOnlyAction = "TEAM_INVITE" | "CAMPAIGN_LAUNCH";

/** Regla pura: ¿puede este usuario hacer una acción sensible? */
export function canPerformSensitiveAction(user: { emailVerified: Date | null } | null): boolean {
  return Boolean(user?.emailVerified);
}

export async function isEmailVerified(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerified: true },
  });
  return canPerformSensitiveAction(user);
}

export type EmailVerificationState = { email: string; verified: boolean };

export async function getEmailVerificationState(userId: string): Promise<EmailVerificationState | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, emailVerified: true },
  });
  if (!user) return null;
  return { email: user.email, verified: Boolean(user.emailVerified) };
}

/**
 * Crea un enlace nuevo (invalidando los anteriores sin usar) y lo envía.
 * No aplica límites: lo llaman el alta y `resendVerificationEmail`.
 */
export async function sendVerificationEmail(
  userId: string,
): Promise<{ status: "sent" | "not_sent" | "already_verified" | "not_found" }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, emailVerified: true },
  });
  if (!user) return { status: "not_found" };
  if (user.emailVerified) return { status: "already_verified" };

  const token = generateToken();
  const now = new Date();
  await prisma.$transaction([
    prisma.emailVerificationToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    }),
    prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(now.getTime() + VERIFY_TOKEN_TTL_MS),
      },
    }),
  ]);

  const url = buildVerifyEmailUrl(token);
  const rendered = renderEmailVerificationEmail({
    name: user.name,
    url,
    expiresInHours: VERIFY_TOKEN_TTL_MS / 3_600_000,
  });
  securityLog("email.verification_sent", { userId: user.id, email: user.email });
  try {
    const result = await sendAccountEmail({
      kind: "EMAIL_VERIFICATION",
      to: user.email,
      ...rendered,
      link: url,
    });
    return { status: result.sent ? "sent" : "not_sent" };
  } catch (error) {
    console.error("[EMAIL EMAIL_VERIFICATION] error enviando", error);
    return { status: "not_sent" };
  }
}

export type ResendResult =
  | { ok: true; status: "sent" | "not_sent" }
  | { ok: false; error: "ALREADY_VERIFIED" | "RATE_LIMITED" | "NOT_FOUND"; message: string };

/** Botón «Reenviar email» del aviso, con límites por usuario e IP. */
export async function resendVerificationEmail(input: {
  userId: string;
  ip: string;
}): Promise<ResendResult> {
  if (await isEmailVerified(input.userId)) {
    return { ok: false, error: "ALREADY_VERIFIED", message: "Tu email ya está confirmado." };
  }
  const cooldown = rateLimit(
    `verify:cooldown:${input.userId}`,
    RESEND_COOLDOWN.limit,
    RESEND_COOLDOWN.windowMs,
  );
  if (!cooldown.success) {
    return {
      ok: false,
      error: "RATE_LIMITED",
      message: "Acabamos de enviarte un email. Espera un minuto antes de pedir otro.",
    };
  }
  const perUser = rateLimit(`verify:user:${input.userId}`, RESEND_USER_LIMIT.limit, RESEND_USER_LIMIT.windowMs);
  const perIp = rateLimit(`verify:ip:${input.ip}`, RESEND_IP_LIMIT.limit, RESEND_IP_LIMIT.windowMs);
  if (!perUser.success || !perIp.success) {
    securityLog("email.verification_rate_limited", {
      userId: input.userId,
      ip: input.ip,
      detail: perUser.success ? "ip" : "user",
    });
    return {
      ok: false,
      error: "RATE_LIMITED",
      message: "Has pedido demasiados emails seguidos. Inténtalo de nuevo dentro de un rato.",
    };
  }

  const result = await sendVerificationEmail(input.userId);
  if (result.status === "not_found") {
    return { ok: false, error: "NOT_FOUND", message: "No encontramos tu cuenta." };
  }
  if (result.status === "already_verified") {
    return { ok: false, error: "ALREADY_VERIFIED", message: "Tu email ya está confirmado." };
  }
  return { ok: true, status: result.status };
}

export type VerifyEmailResult =
  | { ok: true; accountType: "STAFF" | "DINER"; alreadyVerified: boolean }
  | { ok: false; error: "INVALID_TOKEN" | "RATE_LIMITED" };

/**
 * Consume el enlace y marca el email como verificado. Si el enlace ya se usó
 * (doble clic, o el antivirus del correo lo abrió antes) pero la cuenta está
 * verificada, se responde como éxito para no asustar al usuario.
 */
export async function verifyEmailWithToken(input: {
  token: string | undefined;
  ip: string;
}): Promise<VerifyEmailResult> {
  if (!rateLimit(`verify:submit:${input.ip}`, VERIFY_SUBMIT_LIMIT.limit, VERIFY_SUBMIT_LIMIT.windowMs).success) {
    return { ok: false, error: "RATE_LIMITED" };
  }
  const token = input.token ?? "";
  if (token.length < 20 || token.length > 200) return { ok: false, error: "INVALID_TOKEN" };

  const tokenHash = hashToken(token);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, accountType: true, emailVerified: true } } },
  });
  if (!record) {
    securityLog("email.verification_invalid_token", { ip: input.ip });
    return { ok: false, error: "INVALID_TOKEN" };
  }
  const { user } = record;
  if (record.usedAt || record.expiresAt.getTime() < Date.now()) {
    if (user.emailVerified) return { ok: true, accountType: user.accountType, alreadyVerified: true };
    securityLog("email.verification_invalid_token", { userId: user.id, ip: input.ip });
    return { ok: false, error: "INVALID_TOKEN" };
  }

  const now = new Date();
  const consumed = await prisma.$transaction(async (tx) => {
    const res = await tx.emailVerificationToken.updateMany({
      where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (res.count !== 1) return false;
    await tx.user.updateMany({
      where: { id: user.id, emailVerified: null },
      data: { emailVerified: now },
    });
    await tx.emailVerificationToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    });
    return true;
  });
  if (!consumed) {
    const fresh = await prisma.user.findUnique({ where: { id: user.id }, select: { emailVerified: true } });
    return fresh?.emailVerified
      ? { ok: true, accountType: user.accountType, alreadyVerified: true }
      : { ok: false, error: "INVALID_TOKEN" };
  }
  securityLog("email.verified", { userId: user.id, ip: input.ip });
  return { ok: true, accountType: user.accountType, alreadyVerified: Boolean(user.emailVerified) };
}
