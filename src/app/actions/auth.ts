"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth, isGoogleAuthEnabled, signIn, unstable_update } from "@/lib/auth";
import { clientIpFromHeaders } from "@/lib/security-log";
import {
  OAUTH_INTENT_COOKIE,
  OAUTH_INTENT_MAX_AGE_S,
  createOAuthIntent,
  type OAuthZone,
} from "@/domain/auth/oauth-intent";
import { safeCallbackPath } from "@/domain/auth/tokens";
import { requestPasswordReset, resetPasswordWithToken } from "@/domain/auth/password-reset";
import { changePassword, unlinkGoogle } from "@/domain/auth/account-service";
import { resendVerificationEmail } from "@/domain/auth/email-verification";

async function requestIp() {
  return clientIpFromHeaders(await headers());
}

async function setIntentCookie(value: string) {
  const cookieStore = await cookies();
  const h = await headers();
  const secure =
    h.get("x-forwarded-proto") === "https" ||
    (process.env.AUTH_URL ?? "").startsWith("https://");
  cookieStore.set(OAUTH_INTENT_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: OAUTH_INTENT_MAX_AGE_S,
  });
}

/**
 * Arranca "Continuar con Google". Guarda la intención (zona, invitación,
 * destino) en una cookie firmada y redirige a Google.
 */
export async function startGoogleSignIn(input: {
  zone: OAuthZone;
  callbackUrl?: string;
  inviteToken?: string;
  /** Casilla de condiciones y contrato de encargo marcada en /signup. */
  legalAccepted?: boolean;
}) {
  const zone: OAuthZone = input.zone === "diner" ? "diner" : "staff";
  if (!isGoogleAuthEnabled()) {
    redirect(`${zone === "diner" ? "/account/login" : "/login"}?error=Configuration`);
  }
  const callbackUrl = safeCallbackPath(
    input.callbackUrl,
    zone === "diner" ? "/account" : "/dashboard",
  );
  const inviteToken =
    typeof input.inviteToken === "string" && input.inviteToken.length <= 200
      ? input.inviteToken
      : undefined;
  await setIntentCookie(
    createOAuthIntent({ zone, callbackUrl, inviteToken, legalAccepted: input.legalAccepted === true }),
  );
  await signIn("google", { redirectTo: callbackUrl });
}

/** Vincula Google a la cuenta con sesión abierta. */
export async function linkGoogleAction(returnPath: string) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!isGoogleAuthEnabled()) return;
  const zone: OAuthZone = session.user.accountType === "DINER" ? "diner" : "staff";
  const back = safeCallbackPath(returnPath, zone === "diner" ? "/account" : "/dashboard/account");
  await setIntentCookie(
    createOAuthIntent({ zone, callbackUrl: back, linkUserId: session.user.id }),
  );
  await signIn("google", { redirectTo: `${back.split("?")[0]}?google=linked` });
}

export type FormState = { ok: boolean; message?: string } | null;

export async function requestPasswordResetAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Escribe un email válido." };
  }
  const result = await requestPasswordReset({ email, ip: await requestIp() });
  if (result.status === "rate_limited") {
    return {
      ok: false,
      message: "Has hecho demasiadas solicitudes. Espera unos minutos y vuelve a intentarlo.",
    };
  }
  return {
    ok: true,
    message:
      "Si hay una cuenta con ese email, te hemos enviado un enlace para restablecer la contraseña. Revisa tu bandeja de entrada (y la carpeta de spam). El enlace caduca en 1 hora.",
  };
}

export type ResetState =
  | { ok: true; loginPath: string }
  | { ok: false; message: string; invalidToken?: boolean }
  | null;

export async function resetPasswordAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password !== confirm) {
    return { ok: false, message: "Las contraseñas no coinciden." };
  }
  const result = await resetPasswordWithToken({ token, password, ip: await requestIp() });
  if (result.ok) {
    return { ok: true, loginPath: result.accountType === "DINER" ? "/account/login" : "/login" };
  }
  switch (result.error) {
    case "WEAK_PASSWORD":
      return { ok: false, message: result.message ?? "La contraseña no cumple los requisitos." };
    case "RATE_LIMITED":
      return { ok: false, message: "Demasiados intentos. Espera unos minutos." };
    default:
      return {
        ok: false,
        invalidToken: true,
        message: "El enlace no es válido o ha caducado. Pide uno nuevo.",
      };
  }
}

export async function changePasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await auth();
  if (!session?.user) return { ok: false, message: "Tu sesión ha caducado. Vuelve a entrar." };
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (newPassword !== confirm) {
    return { ok: false, message: "Las contraseñas nuevas no coinciden." };
  }
  const result = await changePassword({
    userId: session.user.id,
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword,
    ip: await requestIp(),
  });
  if (!result.ok) return { ok: false, message: result.message };
  // Mantiene esta sesión; las demás (otros dispositivos) quedan cerradas.
  await unstable_update({ reauth: true } as never);
  revalidatePath("/dashboard/account");
  revalidatePath("/account");
  return { ok: true, message: "Contraseña actualizada. Se han cerrado tus otras sesiones." };
}

export async function unlinkGoogleAction(
  _prev: FormState,
  _formData: FormData,
): Promise<FormState> {
  const session = await auth();
  if (!session?.user) return { ok: false, message: "Tu sesión ha caducado. Vuelve a entrar." };
  const result = await unlinkGoogle(session.user.id);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/dashboard/account");
  revalidatePath("/account");
  return { ok: true, message: "Google desvinculado. Entra con tu email y contraseña." };
}

export type ResendVerificationState = { ok: boolean; message: string } | null;

/** Botón «Reenviar email» del aviso de email sin verificar (panel y cuenta). */
export async function resendVerificationEmailAction(
  _prev: ResendVerificationState,
  _formData: FormData,
): Promise<ResendVerificationState> {
  const session = await auth();
  if (!session?.user) return { ok: false, message: "Tu sesión ha caducado. Vuelve a entrar." };
  const result = await resendVerificationEmail({ userId: session.user.id, ip: await requestIp() });
  if (!result.ok) {
    if (result.error === "ALREADY_VERIFIED") {
      revalidatePath("/", "layout");
      return { ok: true, message: result.message };
    }
    return { ok: false, message: result.message };
  }
  return {
    ok: true,
    message:
      result.status === "sent"
        ? `Te hemos enviado un email nuevo a ${session.user.email}. Revisa también la carpeta de spam.`
        : "Hemos generado un enlace nuevo, pero el email no se ha podido enviar (revisa la configuración de correo; en desarrollo el enlace aparece en el log del servidor).",
  };
}
