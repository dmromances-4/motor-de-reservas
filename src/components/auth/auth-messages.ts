import { GOOGLE_ERROR_MESSAGES, type GoogleSignInError } from "@/domain/auth/google-signin-messages";

/**
 * Mensajes de error de inicio de sesión (parámetro ?error= de /login y
 * /account/login). Incluye los códigos propios del login con Google y los de
 * Auth.js. Siempre neutros: nunca dicen si un email existe.
 */
const AUTHJS_MESSAGES: Record<string, string> = {
  CredentialsSignin: "Email o contraseña incorrectos.",
  rate_limited: "Demasiados intentos. Espera unos minutos antes de volver a probar.",
  Configuration: "El inicio de sesión con Google no está disponible ahora mismo.",
  AccessDenied: "No se ha podido iniciar sesión con esa cuenta.",
  OAuthSignin: GOOGLE_ERROR_MESSAGES.default,
  OAuthCallback: GOOGLE_ERROR_MESSAGES.default,
  OAuthCallbackError: GOOGLE_ERROR_MESSAGES.default,
  OAuthAccountNotLinked: "Ese email ya tiene una cuenta. Entra con tu contraseña y vincula Google desde tu cuenta.",
  Verification: "El enlace ha caducado o ya se ha usado.",
};

export function authErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  if (code in GOOGLE_ERROR_MESSAGES) return GOOGLE_ERROR_MESSAGES[code as GoogleSignInError];
  return AUTHJS_MESSAGES[code] ?? "No se ha podido iniciar sesión. Inténtalo de nuevo.";
}

/** Mensajes tras volver de vincular Google desde la cuenta (?google=). */
export function googleLinkMessage(code: string | null | undefined): { ok: boolean; text: string } | null {
  if (!code) return null;
  if (code === "linked") return { ok: true, text: "Google vinculado. Ya puedes entrar con tu cuenta de Google." };
  if (code in GOOGLE_ERROR_MESSAGES) {
    return { ok: false, text: GOOGLE_ERROR_MESSAGES[code as GoogleSignInError] };
  }
  return { ok: false, text: GOOGLE_ERROR_MESSAGES.default };
}
