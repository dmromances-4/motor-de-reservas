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
};

export function buildSegmentWhere(
  venueId: string,
  filters: SegmentFilters,
): Prisma.GuestWhereInput {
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
