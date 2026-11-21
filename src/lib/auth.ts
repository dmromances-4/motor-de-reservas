import NextAuth, { CredentialsSignin } from "next-auth";
import type { JWT } from "next-auth/jwt";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations";
import { rateLimitAll, resetRateLimit } from "@/lib/rate-limit";
import { clientIpFromHeaders, securityLog } from "@/lib/security-log";
import { findUserByEmail, loadSessionUser } from "@/domain/auth/session-user";
import {
  OAUTH_INTENT_COOKIE,
  loginPathForZone,
  readOAuthIntent,
} from "@/domain/auth/oauth-intent";
import { resolveGoogleSignIn } from "@/domain/auth/google-signin";
import { normalizeEmail } from "@/domain/auth/tokens";
import type { AccountType, UserRole } from "@/generated/prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      accountType: AccountType;
      loyaltyPoints: number;
      referralCode: string | null;
      isSuperAdmin: boolean;
      memberships: Array<{
        venueId: string;
        role: UserRole;
        venueName: string;
        venueSlug: string;
      }>;
    };
  }
}

/** El login con Google solo se activa si están las dos variables. */
export function isGoogleAuthEnabled(): boolean {
  return Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

/** Error de credenciales con código propio (llega al cliente como result.code). */
class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}

// Límites de intentos de login (en memoria del proceso).
const LOGIN_IP_LIMIT = { limit: 20, windowMs: 15 * 60 * 1000 };
const LOGIN_EMAIL_LIMIT = { limit: 8, windowMs: 15 * 60 * 1000 };
/** Cada cuánto se recargan de la base los datos de sesión (locales, rol…). */
const SESSION_REFRESH_MS = 60 * 1000;

// Hash de relleno para igualar tiempos cuando el usuario no existe o no tiene contraseña.
let dummyHash: string | null = null;
function getDummyHash() {
  dummyHash ??= bcrypt.hashSync("motor-de-reservas-dummy", 10);
  return dummyHash;
}

type SessionUser = NonNullable<Awaited<ReturnType<typeof loadSessionUser>>>;

type TokenWithUser = JWT & {
  id?: string;
  accountType?: AccountType;
  loyaltyPoints?: number;
  referralCode?: string | null;
  isSuperAdmin?: boolean;
  memberships?: SessionUser["memberships"];
  /** epoch ms del inicio de sesión (o del último cambio de contraseña propio). */
  authAt?: number;
  /** epoch ms de la última recarga desde la base. */
  refreshedAt?: number;
};

function applySessionUser(token: TokenWithUser, user: SessionUser) {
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
  token.refreshedAt = Date.now();
}

const providers = [
  Credentials({
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials, request) {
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
      const valid = await bcrypt.compare(
        parsed.data.password,
        user?.passwordHash ?? getDummyHash(),
      );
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
    },
  }),
  // La vinculación por email la hacemos nosotros en el callback signIn (solo
  // con email verificado por Google), no Auth.js.
  ...(isGoogleAuthEnabled() ? [Google] : []),
];

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers,
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;

      const cookieStore = await cookies();
      const intent = readOAuthIntent(cookieStore.get(OAUTH_INTENT_COOKIE)?.value);
      cookieStore.delete(OAUTH_INTENT_COOKIE);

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
    },
    async jwt({ token, user, account, trigger, session }) {
      const t = token as TokenWithUser;

      if (user && account) {
        let userId: string | undefined = user.id;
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
        applySessionUser(t, dbUser);
        t.authAt = Date.now();
        return t;
      }

      if (!t.id) return t;

      // Recarga periódica: refleja cambios de rol, accesos retirados, nuevos
      // locales y cierra la sesión si la contraseña cambió después del login.
      const stale = !t.refreshedAt || Date.now() - t.refreshedAt > SESSION_REFRESH_MS;
      if (trigger === "update" || stale) {
        const dbUser = await loadSessionUser(t.id);
        if (!dbUser) return null;
        // Quien cambia su propia contraseña conserva esta sesión; las demás se cierran.
        if (trigger === "update" && (session as { reauth?: boolean } | undefined)?.reauth === true) {
          t.authAt = Date.now();
        }
        if (
          dbUser.passwordChangedAt &&
          dbUser.passwordChangedAt.getTime() > (t.authAt ?? 0) + 1000
        ) {
          return null;
        }
        applySessionUser(t, dbUser);
      }
      return t;
    },
    async session({ session, token }) {
      const t = token as TokenWithUser;
      if (session.user) {
        session.user.id = t.id as string;
        session.user.accountType = t.accountType ?? "STAFF";
        session.user.loyaltyPoints = t.loyaltyPoints ?? 0;
        session.user.referralCode = t.referralCode ?? null;
        session.user.isSuperAdmin = Boolean(t.isSuperAdmin);
        session.user.memberships = t.memberships ?? [];
      }
      return session;
    },
  },
});

export async function requireAuth() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

export async function requireDiner() {
  const session = await requireAuth();
  if (session.user.accountType !== "DINER") {
    throw new Error("FORBIDDEN");
  }
  return session;
}

export async function requireVenueAccess(venueId: string) {
  const session = await requireAuth();
  if (session.user.isSuperAdmin) {
    return { session, membership: null };
  }
  const membership = session.user.memberships.find(
    (m) => m.venueId === venueId,
  );
  if (!membership) {
    throw new Error("FORBIDDEN");
  }
  return { session, membership };
}
