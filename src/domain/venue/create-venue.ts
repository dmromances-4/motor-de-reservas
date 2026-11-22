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

export type VenueCreateOptions = {
  /** Datos de partida (alta manual o importada de Google). */
  basics?: {
    address?: string | null;
    city?: string | null;
    postalCode?: string | null;
    phone?: string | null;
  };
  /**
   * Progreso del asistente de alta. Todo local nuevo nace con él (el panel lo
   * usa para retomar el asistente y para el checklist "Primeros pasos").
   */
  onboarding?: {
    createdById?: string | null;
    pendingOwnerEmail?: string | null;
    currentStep?: string;
    completedSteps?: string[];
    draft?: Prisma.InputJsonValue;
  };
};

/**
 * Nested create payload for a new venue (own organization + default
 * "Comida"/"Cena" services + onboarding progress). Shared by /api/signup, the
 * onboarding wizard and the super admin "create venue for a client" flow so
 * all produce identical venues.
 */
export function buildVenueCreateInput(
  venueName: string,
  slug: string,
  options: VenueCreateOptions = {},
): Prisma.VenueCreateWithoutMembershipsInput {
  const basics = options.basics ?? {};
  const onboarding = options.onboarding ?? {};
  return {
    name: venueName,
    slug,
    address: basics.address || null,
    city: basics.city || null,
    postalCode: basics.postalCode || null,
    phone: basics.phone || null,
    organization: {
      create: { name: venueName },
    },
    onboarding: {
      create: {
        currentStep: onboarding.currentStep ?? "google",
        completedSteps: onboarding.completedSteps ?? [],
        createdById: onboarding.createdById ?? null,
        pendingOwnerEmail: onboarding.pendingOwnerEmail ?? null,
        ...(onboarding.draft !== undefined ? { draft: onboarding.draft } : {}),
      },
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
  options?: VenueCreateOptions;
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
      venue: { create: buildVenueCreateInput(input.venueName, slug, input.options) },
    },
    select: { venue: { select: { id: true, name: true, slug: true } } },
  });

  return { ok: true, venue: membership.venue };
}
