import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { findDuplicatePairs, dismissalKey, type DuplicatePair } from "./duplicates";
import { planMerge, type MergeChoices } from "./merge";
import { syncGuests } from "./crm-sync-service";
import { GuestError } from "./guest-service";

/** Clientes que se cargan para buscar duplicados (los más recientes). */
const MAX_DUPLICATE_SCAN = 20_000;

export async function listDuplicatePairs(venueId: string, limit = 100) {
  const [guests, dismissals] = await Promise.all([
    prisma.guest.findMany({
      where: { venueId, anonymizedAt: null },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true },
      orderBy: { updatedAt: "desc" },
      take: MAX_DUPLICATE_SCAN,
    }),
    prisma.guestDuplicateDismissal.findMany({
      where: { venueId },
      select: { guestAId: true, guestBId: true },
    }),
  ]);
  const dismissed = new Set(dismissals.map((d) => dismissalKey(d.guestAId, d.guestBId)));
  const pairs = findDuplicatePairs(guests, dismissed);
  return { total: pairs.length, pairs: pairs.slice(0, limit) };
}

/** Duplicados de un cliente concreto (aviso en la ficha), con una consulta acotada. */
export async function duplicatesOf(venueId: string, guestId: string): Promise<DuplicatePair[]> {
  const g = await prisma.guest.findFirst({
    where: { id: guestId, venueId },
    select: { id: true, firstName: true, lastName: true, email: true, phone: true, anonymizedAt: true },
  });
  if (!g || g.anonymizedAt) return [];
  const digits = (g.phone ?? "").replace(/\D/g, "").slice(-9);
  const local = g.email?.split("@")[0]?.split("+")[0]?.replace(/\./g, "");
  const or: Prisma.GuestWhereInput[] = [];
  if (digits.length >= 6) or.push({ phone: { contains: digits.slice(-6) } });
  if (local && local.length >= 3) or.push({ email: { contains: local.slice(0, 3), mode: "insensitive" } });
  if (g.lastName) {
    or.push({
      firstName: { startsWith: g.firstName.slice(0, 1), mode: "insensitive" },
      lastName: { startsWith: g.lastName.slice(0, 1), mode: "insensitive" },
    });
  }
  if (!or.length) return [];
  const [candidates, dismissals] = await Promise.all([
    prisma.guest.findMany({
      where: { venueId, anonymizedAt: null, id: { not: guestId }, OR: or },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true },
      take: 1000,
    }),
    prisma.guestDuplicateDismissal.findMany({
      where: { OR: [{ guestAId: guestId }, { guestBId: guestId }] },
      select: { guestAId: true, guestBId: true },
    }),
  ]);
  const dismissed = new Set(dismissals.map((d) => dismissalKey(d.guestAId, d.guestBId)));
  return findDuplicatePairs([g, ...candidates], dismissed).filter((p) => p.a === guestId || p.b === guestId);
}

export async function dismissDuplicate(venueId: string, x: string, y: string) {
  const [a, b] = dismissalKey(x, y).split("|");
  const count = await prisma.guest.count({ where: { venueId, id: { in: [a, b] } } });
  if (count !== 2) throw new GuestError("Cliente no encontrado");
  await prisma.guestDuplicateDismissal.upsert({
    where: { guestAId_guestBId: { guestAId: a, guestBId: b } },
    update: {},
    create: { venueId, guestAId: a, guestBId: b },
  });
}

export type MergeSummary = {
  primaryId: string;
  reservations: number;
  notes: number;
  tags: number;
};

/**
 * Fusiona `secondaryId` en `primaryId`: reasigna reservas, lista de espera,
 * notas, etiquetas, campañas, canjes, conversaciones e historial; combina los
 * datos según `choices` y borra el secundario. Todo en una transacción.
 */
export async function mergeGuests(
  venueId: string,
  primaryId: string,
  secondaryId: string,
  choices: MergeChoices = {},
  actorName?: string | null,
): Promise<MergeSummary> {
  if (primaryId === secondaryId) throw new GuestError("Elige dos clientes distintos");
  const [primary, secondary] = await Promise.all([
    prisma.guest.findFirst({ where: { id: primaryId, venueId } }),
    prisma.guest.findFirst({ where: { id: secondaryId, venueId } }),
  ]);
  if (!primary || !secondary) throw new GuestError("Cliente no encontrado");
  if (primary.anonymizedAt || secondary.anonymizedAt) {
    throw new GuestError("No se pueden fusionar clientes anonimizados");
  }
  const merged = planMerge(primary, secondary, choices);

  const summary = await prisma.$transaction(async (tx) => {
    const where = { guestId: secondaryId };
    const reservations = await tx.reservation.updateMany({ where, data: { guestId: primaryId } });
    await tx.waitlistEntry.updateMany({ where, data: { guestId: primaryId } });
    const notes = await tx.guestNote.updateMany({ where, data: { guestId: primaryId } });
    await tx.campaignDelivery.updateMany({ where, data: { guestId: primaryId } });
    await tx.promoRedemption.updateMany({ where, data: { guestId: primaryId } });
    await tx.agentConversation.updateMany({ where, data: { guestId: primaryId } });
    await tx.channelIdentity.updateMany({ where, data: { guestId: primaryId } });
    await tx.guestEvent.updateMany({ where, data: { guestId: primaryId } });

    // Etiquetas: se añaden las manuales del secundario que el principal no tenga.
    // Las automáticas se recalculan después con el historial unido.
    const tags = await tx.guestTagAssignment.findMany({ where: { guestId: secondaryId, source: "MANUAL" } });
    const added = await tx.guestTagAssignment.createMany({
      data: tags.map((t) => ({ guestId: primaryId, tagId: t.tagId, source: "MANUAL" })),
      skipDuplicates: true,
    });

    await tx.guest.delete({ where: { id: secondaryId } });
    await tx.guest.update({
      where: { id: primaryId },
      data: {
        ...merged,
        preferences: merged.preferences as Prisma.InputJsonValue,
        events: {
          create: {
            type: "MERGED",
            actorName: actorName ?? null,
            data: {
              mergedId: secondaryId,
              mergedName: `${secondary.firstName} ${secondary.lastName ?? ""}`.trim(),
              mergedEmail: secondary.email,
              mergedPhone: secondary.phone,
              reservations: reservations.count,
              notes: notes.count,
              tags: added.count,
            },
          },
        },
      },
    });
    return { primaryId, reservations: reservations.count, notes: notes.count, tags: added.count };
  });

  await syncGuests(venueId, [primaryId]);
  return summary;
}

/** Datos de dos clientes para la vista de comparación. */
export async function loadMergeComparison(venueId: string, aId: string, bId: string) {
  const guests = await prisma.guest.findMany({
    where: { venueId, id: { in: [aId, bId] } },
    include: {
      tagAssignments: { include: { tag: true } },
      _count: { select: { reservations: true, guestNotes: true } },
    },
  });
  const a = guests.find((g) => g.id === aId);
  const b = guests.find((g) => g.id === bId);
  if (!a || !b || aId === bId) return null;
  return { a, b };
}
