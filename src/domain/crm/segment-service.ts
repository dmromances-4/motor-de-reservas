import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { consentWhere } from "./consent";

export type SegmentFilters = {
  /** Nombres de etiqueta (compatibilidad con segmentos previos a GuestTag). */
  tags?: string[];
  /** Solo clientes con algún consentimiento de comunicaciones. */
  consentOnly?: boolean;
  minVisits?: number;
  lastVisitWithinDays?: number;
  hasEmail?: boolean;
  hasPhone?: boolean;
  /** Clientes añadidos a mano (acción masiva "añadir a segmento"). */
  guestIds?: string[];
};

function hasCriteria(f: SegmentFilters): boolean {
  return !!(
    f.tags?.length ||
    f.consentOnly ||
    (f.minVisits != null && f.minVisits > 0) ||
    (f.lastVisitWithinDays != null && f.lastVisitWithinDays > 0) ||
    f.hasEmail ||
    f.hasPhone
  );
}

/** Descripción legible de un segmento para el listado. */
export function describeSegment(f: SegmentFilters): string {
  const parts: string[] = [];
  if (f.tags?.length) parts.push(`Etiquetas: ${f.tags.join(", ")}`);
  if (f.minVisits) parts.push(`≥ ${f.minVisits} visitas`);
  if (f.lastVisitWithinDays) parts.push(`Vino en los últimos ${f.lastVisitWithinDays} días`);
  if (f.hasEmail) parts.push("Con email");
  if (f.hasPhone) parts.push("Con teléfono");
  if (f.consentOnly) parts.push("Con consentimiento");
  const criteria = parts.join(" · ");
  const manual = f.guestIds?.length
    ? `${f.guestIds.length} ${f.guestIds.length === 1 ? "cliente añadido" : "clientes añadidos"} a mano`
    : "";
  if (criteria && manual) return `${criteria} — o ${manual}`;
  return criteria || manual || "Todos los clientes";
}

export function buildSegmentWhere(
  venueId: string,
  filters: SegmentFilters,
): Prisma.GuestWhereInput {
  const ids = filters.guestIds?.filter((x) => typeof x === "string") ?? [];
  if (ids.length) {
    if (!hasCriteria(filters)) return { venueId, id: { in: ids } };
    const criteria = buildSegmentWhere(venueId, { ...filters, guestIds: undefined });
    delete criteria.venueId;
    return { venueId, OR: [criteria, { id: { in: ids } }] };
  }
  const where: Prisma.GuestWhereInput = { venueId };
  const and: Prisma.GuestWhereInput[] = [];

  // Los segmentos guardan nombres de etiqueta: el cliente debe tenerlas todas.
  if (filters.tags?.length) {
    for (const name of filters.tags) {
      and.push({
        tagAssignments: {
          some: { tag: { name: { equals: name, mode: "insensitive" } } },
        },
      });
    }
  }
  if (filters.consentOnly) {
    and.push(consentWhere);
  }
  if (and.length) where.AND = and;
  if (filters.minVisits != null && filters.minVisits > 0) {
    where.visitCount = { gte: filters.minVisits };
  }
  if (filters.lastVisitWithinDays != null && filters.lastVisitWithinDays > 0) {
    const since = new Date();
    since.setDate(since.getDate() - filters.lastVisitWithinDays);
    where.lastVisitAt = { gte: since };
  }
  if (filters.hasEmail) {
    where.email = { not: null };
  }
  if (filters.hasPhone) {
    where.phone = { not: null };
  }

  return where;
}

export async function resolveSegmentGuests(
  segmentId: string,
  limit?: number,
) {
  const segment = await prisma.guestSegment.findUnique({
    where: { id: segmentId },
  });
  if (!segment) throw new Error("SEGMENT_NOT_FOUND");

  const filters = segment.filters as SegmentFilters;
  return prisma.guest.findMany({
    where: buildSegmentWhere(segment.venueId, filters),
    take: limit,
    orderBy: { updatedAt: "desc" },
  });
}

export async function countSegmentGuests(segmentId: string) {
  const segment = await prisma.guestSegment.findUnique({
    where: { id: segmentId },
  });
  if (!segment) throw new Error("SEGMENT_NOT_FOUND");

  const filters = segment.filters as SegmentFilters;
  return prisma.guest.count({
    where: buildSegmentWhere(segment.venueId, filters),
  });
}
