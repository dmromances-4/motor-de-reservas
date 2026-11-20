import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export function slugifyVenueName(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** Returns a slug for `venueName` that is not yet used by any venue. */
export async function resolveUniqueVenueSlug(venueName: string) {
  const base = slugifyVenueName(venueName) || "local";
  const taken = await prisma.venue.findUnique({ where: { slug: base } });
  return taken ? `${base}-${Date.now().toString(36)}` : base;
}

/**
 * Nested create payload for a new venue (own organization + default
 * "Comida"/"Cena" services). Shared by /api/signup and the dashboard
 * "create venue" flow so both produce identical venues.
 */
export function buildVenueCreateInput(
  venueName: string,
  slug: string,
): Prisma.VenueCreateWithoutMembershipsInput {
  return {
    name: venueName,
    slug,
    organization: {
      create: { name: venueName },
    },
    services: {
      create: [
        {
          name: "Comida",
          sortOrder: 0,
          durationMinutes: 90,
          schedules: {
            create: [1, 2, 3, 4, 5, 6].map((day) => ({
              dayOfWeek: day,
              openTime: "13:00",
              closeTime: "16:00",
            })),
          },
        },
        {
          name: "Cena",
          sortOrder: 1,
          durationMinutes: 120,
          schedules: {
            create: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
              dayOfWeek: day,
              openTime: "20:00",
              closeTime: "23:30",
            })),
          },
        },
      ],
    },
  };
}

export type CreateVenueForUserResult =
  | { ok: true; venue: { id: string; name: string; slug: string } }
  | { ok: false; error: "USER_NOT_FOUND" | "NOT_STAFF" | "ALREADY_HAS_VENUE" };

/**
 * Creates a venue owned by an existing (logged-in) user that has no venue yet.
 */
export async function createVenueForUser(input: {
  userId: string;
  venueName: string;
}): Promise<CreateVenueForUserResult> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: {
      id: true,
      accountType: true,
      isSuperAdmin: true,
      _count: { select: { memberships: true } },
    },
  });
  if (!user) return { ok: false, error: "USER_NOT_FOUND" };
  if (user.accountType !== "STAFF" && !user.isSuperAdmin) {
    return { ok: false, error: "NOT_STAFF" };
  }
  if (user._count.memberships > 0) {
    return { ok: false, error: "ALREADY_HAS_VENUE" };
  }

  const slug = await resolveUniqueVenueSlug(input.venueName);
  const membership = await prisma.membership.create({
    data: {
      role: "OWNER",
      user: { connect: { id: user.id } },
      venue: { create: buildVenueCreateInput(input.venueName, slug) },
    },
    select: { venue: { select: { id: true, name: true, slug: true } } },
  });

  return { ok: true, venue: membership.venue };
}
