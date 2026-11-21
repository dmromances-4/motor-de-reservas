import NextAuth from "next-auth";
import { cookies } from "next/headers";
import { OAUTH_INTENT_COOKIE } from "@/domain/auth/oauth-intent";
import {
  buildProviders,
  isGoogleAuthEnabled,
  jwtCallback,
  signInCallback,
  type TokenWithUser,
} from "@/lib/auth-config";
import type { AccountType, UserRole } from "@/generated/prisma/client";

export { isGoogleAuthEnabled };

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

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: buildProviders(),
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;
      const cookieStore = await cookies();
      return signInCallback(
        { user, account, profile },
        {
          get: (name) => cookieStore.get(name)?.value,
          delete: (name) => cookieStore.delete(name),
        },
        OAUTH_INTENT_COOKIE,
      );
    },
    jwt: (params) => jwtCallback(params),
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
