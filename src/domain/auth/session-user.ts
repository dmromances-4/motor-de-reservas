import { prisma } from "@/lib/prisma";
import type { AccountType, UserRole } from "@/generated/prisma/client";

/** Campos del usuario que viajan en el JWT de sesión. */
export type SessionUserData = {
  id: string;
  email: string;
  name: string;
  image: string | null;
  accountType: AccountType;
  loyaltyPoints: number;
  referralCode: string | null;
  isSuperAdmin: boolean;
  passwordChangedAt: Date | null;
  memberships: Array<{
    venueId: string;
    role: UserRole;
    venueName: string;
    venueSlug: string;
  }>;
};

export async function loadSessionUser(userId: string): Promise<SessionUserData | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        include: { venue: { select: { name: true, slug: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    accountType: user.accountType,
    loyaltyPoints: user.loyaltyPoints,
    referralCode: user.referralCode,
    isSuperAdmin: user.isSuperAdmin,
    passwordChangedAt: user.passwordChangedAt,
    memberships: user.memberships.map((m) => ({
      venueId: m.venueId,
      role: m.role,
      venueName: m.venue.name,
      venueSlug: m.venue.slug,
    })),
  };
}

/** Busca un usuario por email sin distinguir mayúsculas. */
export function findUserByEmail(email: string) {
  return prisma.user.findFirst({
    where: { email: { equals: email.trim(), mode: "insensitive" } },
  });
}
