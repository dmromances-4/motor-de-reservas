import { safeCallbackPath, signPayload, verifyPayload } from "./tokens";

/**
 * "Intención" del inicio de sesión con Google: desde qué zona se pulsa el
 * botón (staff o comensal), si viene de una invitación de equipo o si es una
 * vinculación desde la cuenta. Viaja en una cookie httpOnly firmada con
 * AUTH_SECRET y de 10 minutos, que el callback de Auth.js lee al volver de Google.
 */

export const OAUTH_INTENT_COOKIE = "mr_oauth_intent";
export const OAUTH_INTENT_MAX_AGE_S = 10 * 60;
const PURPOSE = "oauth-intent";

export type OAuthZone = "staff" | "diner";

export type OAuthIntent = {
  zone: OAuthZone;
  /** Ruta interna a la que volver si todo va bien. */
  callbackUrl: string;
  /** Token en claro de una invitación de equipo (se valida por hash). */
  inviteToken?: string;
  /** Vinculación desde la cuenta: id del usuario con sesión abierta. */
  linkUserId?: string;
  /** El usuario marcó en /signup la aceptación de condiciones y encargo. */
  legalAccepted?: boolean;
  /** Caducidad (epoch ms). */
  exp: number;
};

export function createOAuthIntent(
  input: Omit<OAuthIntent, "exp" | "callbackUrl"> & { callbackUrl?: string },
  now = Date.now(),
): string {
  const intent: OAuthIntent = {
    zone: input.zone === "diner" ? "diner" : "staff",
    callbackUrl: safeCallbackPath(
      input.callbackUrl,
      input.zone === "diner" ? "/account" : "/dashboard",
    ),
    exp: now + OAUTH_INTENT_MAX_AGE_S * 1000,
  };
  if (input.inviteToken) intent.inviteToken = input.inviteToken;
  if (input.linkUserId) intent.linkUserId = input.linkUserId;
  if (input.legalAccepted === true) intent.legalAccepted = true;
  return signPayload(intent, PURPOSE);
}

export function readOAuthIntent(
  cookieValue: string | undefined,
  now = Date.now(),
): OAuthIntent | null {
  const intent = verifyPayload<OAuthIntent>(cookieValue, PURPOSE);
  if (!intent || typeof intent.exp !== "number" || intent.exp < now) return null;
  if (intent.zone !== "staff" && intent.zone !== "diner") return null;
  return {
    ...intent,
    callbackUrl: safeCallbackPath(
      intent.callbackUrl,
      intent.zone === "diner" ? "/account" : "/dashboard",
    ),
  };
}

/** Página de login a la que volver con ?error= según la zona. */
export function loginPathForZone(zone: OAuthZone): string {
  return zone === "diner" ? "/account/login" : "/login";
}
