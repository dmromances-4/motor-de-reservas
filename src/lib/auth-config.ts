import { CredentialsSignin, type Account, type Profile, type User } from "next-auth";
import { decode, type JWT } from "next-auth/jwt";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations";
import { rateLimitAll, resetRateLimit } from "@/lib/rate-limit";
import { clientIpFromHeaders, securityLog } from "@/lib/security-log";
import { findUserByEmail, loadSessionUser, type SessionUserData } from "@/domain/auth/session-user";
import { loginPathForZone, readOAuthIntent, type OAuthIntent } from "@/domain/auth/oauth-intent";
import { resolveGoogleSignIn } from "@/domain/auth/google-signin";
import { normalizeEmail } from "@/domain/auth/tokens";
import type { AccountType } from "@/generated/prisma/client";

/**
 * Piezas de la configuración de Auth.js separadas de `NextAuth()` para poder
 * probarlas sin servidor: proveedores, authorize de credenciales y callbacks
 * signIn/jwt/session. `src/lib/auth.ts` las conecta con las cookies de Next.
 */

type AuthEnv = Record<string, string | undefined>;

/** El login con Google solo se activa si están las dos variables. */
export function isGoogleAuthEnabled(env: AuthEnv = process.env): boolean {
  return Boolean(env.AUTH_GOOGLE_ID?.trim() && env.AUTH_GOOGLE_SECRET?.trim());
}

/** Error de credenciales con código propio (llega al cliente como result.code). */
export class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}

// Límites de intentos de login (en memoria del proceso).
export const LOGIN_IP_LIMIT = { limit: 20, windowMs: 15 * 60 * 1000 };
export const LOGIN_EMAIL_LIMIT = { limit: 8, windowMs: 15 * 60 * 1000 };
/** Cada cuánto se recargan de la base los datos de sesión (locales, rol…). */
export const SESSION_REFRESH_MS = 60 * 1000;

// Hash de relleno para igualar tiempos cuando el usuario no existe o no tiene contraseña.
let dummyHash: string | null = null;
function getDummyHash() {
  dummyHash ??= bcrypt.hashSync("motor-de-reservas-dummy", 10);
  return dummyHash;
}

/** authorize() del proveedor de credenciales, con rate limit por IP y por email. */
export async function authorizeCredentials(
  credentials: Partial<Record<string, unknown>> | undefined,
  request: { headers?: Headers } | undefined,
): Promise<User | null> {
  const parsed = loginSchema.safeParse(credentials);
  if (!parsed.success) return null;

  const ip = clientIpFromHeaders(request?.headers);
  const email = normalizeEmail(parsed.data.email);
  const emailKey = `login:email:${email}`;
  const allowed = rateLimitAll([
    { key: `login:ip:${ip}`, ...LOGIN_IP_LIMIT },
    { key: emailKey, ...LOGIN_EMAIL_LIMIT },
  ]).success;
  if (!allowed) {
    securityLog("login.rate_limited", { email, ip });
    throw new RateLimitedSignin();
  }

  const user = await findUserByEmail(email);
  const valid = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? getDummyHash());
  if (!user || !user.passwordHash || !valid) {
    securityLog("login.failed", {
      email,
      ip,
      userId: user?.id,
      detail: !user ? "unknown_email" : !user.passwordHash ? "no_password" : "bad_password",
    });
    return null;
  }

  resetRateLimit(emailKey);
  securityLog("login.success", { userId: user.id, ip });
  return { id: user.id, email: user.email, name: user.name };
}

export function buildProviders(env: AuthEnv = process.env) {
  return [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: (credentials, request) => authorizeCredentials(credentials, request),
    }),
    // La vinculación por email la hacemos nosotros en el callback signIn (solo
    // con email verificado por Google), no Auth.js. Auth.js lee
    // AUTH_GOOGLE_ID/AUTH_GOOGLE_SECRET automáticamente.
    ...(isGoogleAuthEnabled(env) ? [Google] : []),
  ];
}

// ---------------------------------------------------------------------------
// Callbacks
// ---------------------------------------------------------------------------

export const SESSION_COOKIE_NAMES = ["__Secure-authjs.session-token", "authjs.session-token"] as const;

/**
 * Id del usuario de la sesión ya abierta en el navegador (a partir de la
 * cookie de sesión de Auth.js), o null. Se usa para confirmar que una
 * vinculación de Google la pide de verdad el usuario con sesión.
 */
export async function sessionUserIdFromCookies(
  getCookie: (name: string) => string | undefined,
  secret: string | undefined = process.env.AUTH_SECRET,
): Promise<string | null> {
  if (!secret) return null;
  for (const name of SESSION_COOKIE_NAMES) {
    const value = getCookie(name);
    if (!value) continue;
    try {
      const token = await decode({ token: value, secret, salt: name });
      const id = (token as { id?: unknown; sub?: unknown } | null)?.id ?? token?.sub;
      if (typeof id === "string") return id;
    } catch {
      // cookie corrupta o firmada con otro secreto
    }
  }
  return null;
}

export type CookieAccess = {
  get: (name: string) => string | undefined;
  delete: (name: string) => void;
};

/**
 * Callback signIn. Credenciales: siempre true (authorize ya validó).
 * Google: resuelve el usuario de nuestra base (vinculación por email
 * verificado, alta como DINER/STAFF según la zona, invitaciones…) y devuelve
 * true o una ruta de error.
 */
export async function signInCallback(
  params: { user: User; account?: Account | null; profile?: Profile },
  cookies: CookieAccess,
  intentCookieName: string,
): Promise<boolean | string> {
  const { user, account, profile } = params;
  if (account?.provider !== "google") return true;

  const intent: OAuthIntent | null = readOAuthIntent(cookies.get(intentCookieName));
  cookies.delete(intentCookieName);

  // Una vinculación solo vale si quien vuelve de Google sigue siendo el
  // usuario que la pidió (evita que una cookie de intención olvidada en un
  // ordenador compartido enlace el Google de otra persona).
  if (intent?.linkUserId) {
    const sessionUserId = await sessionUserIdFromCookies(cookies.get);
    if (sessionUserId !== intent.linkUserId) {
      securityLog("google.rejected", { userId: intent.linkUserId, detail: "link_session_mismatch" });
      return `${intent.callbackUrl.split("?")[0]}?google=link_session`;
    }
  }

  const googleProfile = profile as
    | { email?: string; email_verified?: boolean; name?: string; picture?: string }
    | undefined;
  const result = await resolveGoogleSignIn(
    {
      providerAccountId: account.providerAccountId,
      email: googleProfile?.email ?? user.email,
      emailVerified: googleProfile?.email_verified === true,
      name: googleProfile?.name ?? user.name,
      image: googleProfile?.picture ?? user.image,
    },
    intent,
  );

  if (!result.ok) {
    if (intent?.linkUserId) {
      return `${intent.callbackUrl.split("?")[0]}?google=${result.error}`;
    }
    if (intent?.inviteToken) {
      return `/invite/${encodeURIComponent(intent.inviteToken)}?error=${result.error}`;
    }
    return `${loginPathForZone(intent?.zone ?? "staff")}?error=${result.error}`;
  }
  // El callback jwt carga el usuario de nuestra base a partir de la cuenta vinculada.
  user.id = result.userId;
  return true;
}

export type TokenWithUser = JWT & {
  id?: string;
  accountType?: AccountType;
  loyaltyPoints?: number;
  referralCode?: string | null;
  isSuperAdmin?: boolean;
  memberships?: SessionUserData["memberships"];
  /** epoch ms del inicio de sesión (o del último cambio de contraseña propio). */
  authAt?: number;
  /** epoch ms de la última recarga desde la base. */
  refreshedAt?: number;
};

function applySessionUser(token: TokenWithUser, user: SessionUserData, now: number) {
  token.id = user.id;
  token.sub = user.id;
  token.name = user.name;
  token.email = user.email;
  token.picture = user.image;
  token.accountType = user.accountType;
  token.loyaltyPoints = user.loyaltyPoints;
  token.referralCode = user.referralCode;
  token.isSuperAdmin = user.isSuperAdmin;
  token.memberships = user.memberships;
  token.refreshedAt = now;
}

/**
 * Callback jwt. En el login rellena el token desde nuestra base (para Google,
 * a partir de la cuenta vinculada). Después recarga cada SESSION_REFRESH_MS
 * para reflejar cambios de rol o accesos retirados, y cierra la sesión si la
 * contraseña cambió después de iniciarla.
 */
export async function jwtCallback(
  params: {
    token: JWT;
    user?: User | null;
    account?: Account | null;
    trigger?: "signIn" | "signUp" | "update";
    session?: unknown;
  },
  now = Date.now(),
): Promise<JWT | null> {
  const { token, user, account, trigger, session } = params;
  const t = token as TokenWithUser;

  if (user && account) {
    let userId: string | undefined = user.id ?? undefined;
    if (account.provider === "google") {
      const linked = await prisma.account.findUnique({
        where: {
          provider_providerAccountId: {
            provider: "google",
            providerAccountId: account.providerAccountId,
          },
        },
        select: { userId: true },
      });
      userId = linked?.userId;
    }
    if (!userId) return null;
    const dbUser = await loadSessionUser(userId);
    if (!dbUser) return null;
    applySessionUser(t, dbUser, now);
    t.authAt = now;
    return t;
  }

  if (!t.id) return t;

  const stale = !t.refreshedAt || now - t.refreshedAt > SESSION_REFRESH_MS;
  if (trigger === "update" || stale) {
    const dbUser = await loadSessionUser(t.id);
    if (!dbUser) return null;
    // Quien cambia su propia contraseña conserva esta sesión; las demás se cierran.
    if (trigger === "update" && (session as { reauth?: boolean } | undefined)?.reauth === true) {
      t.authAt = now;
    }
    // Sesiones anteriores a este cambio (authAt ausente) también se cierran.
    if (dbUser.passwordChangedAt && dbUser.passwordChangedAt.getTime() > (t.authAt ?? 0) + 1000) {
      return null;
    }
    applySessionUser(t, dbUser, now);
  }
  return t;
}
