import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  ACTIVE_RESERVATION_STATUSES,
  IN_HOUSE_STATUSES,
  VISIT_FINISHED_STATUSES,
} from "@/domain/reservations/status";
import {
  AUTO_TAG_META,
  AUTO_TAG_RULES,
  diffAutoAssignments,
  evaluateAutoTag,
  parseAutoTagConfig,
  type AutoTagConfigs,
  type AutoTagRule,
  type DesiredAssignment,
} from "./auto-tags";
import { statsFromAggregates, type StatusAggregateRow } from "./guest-stats";

/**
 * Recalcula los contadores desnormalizados del cliente (visitas, no-shows,
 * última visita) desde sus reservas y aplica las etiquetas automáticas.
 *
 * Se ejecuta: al abrir la ficha (un cliente), tras fusionar, al guardar la
 * configuración de etiquetas y en segundo plano desde el listado si los datos
 * tienen más de SYNC_MAX_AGE_MS (ver `syncVenueIfStale`), además del cron
 * `/api/cron/crm-sync`.
 */

export const SYNC_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const VISIT_STATUSES = [...VISIT_FINISHED_STATUSES, ...IN_HOUSE_STATUSES];
const UPCOMING_STATUSES = ACTIVE_RESERVATION_STATUSES.filter(
  (s) => !(IN_HOUSE_STATUSES as readonly string[]).includes(s),
);
const BATCH = 1000;

export type AutoTagDefinition = {
  id: string;
  rule: AutoTagRule;
  name: string;
  color: string;
  config: AutoTagConfigs[AutoTagRule];
};

/** Garantiza que existan las 5 etiquetas automáticas del local (crea las que falten). */
export async function ensureAutoTags(venueId: string): Promise<AutoTagDefinition[]> {
  const existing = await prisma.guestTag.findMany({
    where: { venueId, autoRule: { in: [...AUTO_TAG_RULES] } },
  });
  const byRule = new Map(existing.map((t) => [t.autoRule as AutoTagRule, t]));
  const missing = AUTO_TAG_RULES.filter((r) => !byRule.has(r));
  if (missing.length) {
    const names = await prisma.guestTag.findMany({ where: { venueId }, select: { name: true } });
    const taken = new Set(names.map((n) => n.name.toLowerCase()));
    for (const rule of missing) {
      const meta = AUTO_TAG_META[rule];
      // Si ya hay una etiqueta manual con ese nombre no se pisa: se crea "Nombre (auto)".
      const name = taken.has(meta.name.toLowerCase()) ? `${meta.name} (auto)` : meta.name;
      const created = await prisma.guestTag.upsert({
        where: { venueId_autoRule: { venueId, autoRule: rule } },
        update: {},
        create: { venueId, name, color: meta.color, autoRule: rule },
      });
      taken.add(name.toLowerCase());
      byRule.set(rule, created);
    }
  }
  return AUTO_TAG_RULES.map((rule) => {
    const t = byRule.get(rule)!;
    return { id: t.id, rule, name: t.name, color: t.color, config: parseAutoTagConfig(rule, t.autoConfig) };
  });
}

export async function updateAutoTagConfig(
  venueId: string,
  rule: AutoTagRule,
  config: unknown,
): Promise<void> {
  await ensureAutoTags(venueId);
  const parsed = parseAutoTagConfig(rule, config);
  await prisma.guestTag.update({
    where: { venueId_autoRule: { venueId, autoRule: rule } },
    data: { autoConfig: parsed as Prisma.InputJsonValue },
  });
}

type SyncResult = { guests: number; updatedCounters: number; tagsAdded: number; tagsRemoved: number };

/** Sincroniza todos los clientes del local, o solo `guestIds`. */
export async function syncGuests(
  venueId: string,
  guestIds?: string[],
  now: Date = new Date(),
): Promise<SyncResult> {
  const result: SyncResult = { guests: 0, updatedCounters: 0, tagsAdded: 0, tagsRemoved: 0 };
  const tags = await ensureAutoTags(venueId);
  const regular = tags.find((t) => t.rule === "REGULAR")!.config as AutoTagConfigs["REGULAR"];
  const recentSince = new Date(now.getTime() - regular.windowDays * 86_400_000);

  let cursor: string | undefined;
  for (;;) {
    const guests = await prisma.guest.findMany({
      where: { venueId, ...(guestIds ? { id: { in: guestIds } } : {}) },
      select: {
        id: true,
        createdAt: true,
        lifetimeSpendCents: true,
        visitCount: true,
        noShowCount: true,
        lastVisitAt: true,
        anonymizedAt: true,
        updatedAt: true,
      },
      orderBy: { id: "asc" },
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    if (!guests.length) break;
    cursor = guests[guests.length - 1].id;
    const ids = guests.map((g) => g.id);

    const [aggRows, recentRows, upcomingRows, autoAssignments] = await Promise.all([
      prisma.reservation.groupBy({
        by: ["guestId", "status"],
        where: { venueId, guestId: { in: ids } },
        _count: { _all: true },
        _min: { dateTime: true },
        _max: { dateTime: true },
      }),
      prisma.reservation.groupBy({
        by: ["guestId"],
        where: {
          venueId,
          guestId: { in: ids },
          status: { in: [...VISIT_STATUSES] },
          dateTime: { gte: recentSince, lte: now },
        },
        _count: { _all: true },
      }),
      prisma.reservation.groupBy({
        by: ["guestId"],
        where: {
          venueId,
          guestId: { in: ids },
          status: { in: [...UPCOMING_STATUSES] },
          dateTime: { gte: now },
        },
        _count: { _all: true },
      }),
      prisma.guestTagAssignment.findMany({
        where: { guestId: { in: ids }, source: "AUTO" },
        select: { guestId: true, tagId: true, reason: true },
      }),
    ]);

    const stats = statsFromAggregates(aggRows as unknown as StatusAggregateRow[]);
    const recent = new Map(recentRows.map((r) => [r.guestId, r._count._all]));
    const upcoming = new Set(upcomingRows.map((r) => r.guestId));
    const currentByGuest = new Map<string, { tagId: string; reason: string | null }[]>();
    for (const a of autoAssignments) {
      const list = currentByGuest.get(a.guestId) ?? [];
      list.push({ tagId: a.tagId, reason: a.reason });
      currentByGuest.set(a.guestId, list);
    }

    const ops: Prisma.PrismaPromise<unknown>[] = [];
    for (const g of guests) {
      const s = stats.get(g.id) ?? {
        visits: 0,
        noShows: 0,
        cancellations: 0,
        firstVisitAt: null,
        lastVisitAt: null,
      };
      const desired: DesiredAssignment[] = [];
      if (!g.anonymizedAt) {
        for (const t of tags) {
          const v = evaluateAutoTag(
            t.rule,
            t.config,
            {
              visits: s.visits,
              recentVisits: recent.get(g.id) ?? 0,
              noShows: s.noShows,
              totalSpendCents: g.lifetimeSpendCents,
              firstVisitAt: s.firstVisitAt,
              lastVisitAt: s.lastVisitAt,
              createdAt: g.createdAt,
              hasUpcoming: upcoming.has(g.id),
            },
            now,
          );
          if (v.applies) desired.push({ tagId: t.id, reason: v.reason });
        }
      }
      const diff = diffAutoAssignments(currentByGuest.get(g.id) ?? [], desired);
      if (diff.remove.length) {
        ops.push(
          prisma.guestTagAssignment.deleteMany({
            where: { guestId: g.id, tagId: { in: diff.remove }, source: "AUTO" },
          }),
        );
        result.tagsRemoved += diff.remove.length;
      }
      if (diff.add.length) {
        // Si el equipo ya la puso a mano, se respeta la asignación manual.
        ops.push(
          prisma.guestTagAssignment.createMany({
            data: diff.add.map((d) => ({ guestId: g.id, tagId: d.tagId, source: "AUTO", reason: d.reason })),
            skipDuplicates: true,
          }),
        );
        result.tagsAdded += diff.add.length;
      }
      for (const u of diff.update) {
        ops.push(
          prisma.guestTagAssignment.updateMany({
            where: { guestId: g.id, tagId: u.tagId, source: "AUTO" },
            data: { reason: u.reason },
          }),
        );
      }
      const countersChanged =
        g.visitCount !== s.visits ||
        g.noShowCount !== s.noShows ||
        (g.lastVisitAt?.getTime() ?? null) !== (s.lastVisitAt?.getTime() ?? null);
      if (countersChanged) result.updatedCounters++;
      ops.push(
        prisma.guest.update({
          where: { id: g.id },
          data: {
            ...(countersChanged
              ? { visitCount: s.visits, noShowCount: s.noShows, lastVisitAt: s.lastVisitAt }
              : {}),
            statsSyncedAt: now,
            // Recalcular no es una edición: se conserva updatedAt (orden por defecto del listado).
            updatedAt: g.updatedAt,
          },
          select: { id: true },
        }),
      );
    }
    for (let i = 0; i < ops.length; i += 200) {
      await prisma.$transaction(ops.slice(i, i + 200));
    }
    result.guests += guests.length;
    if (guests.length < BATCH) break;
  }
  return result;
}

/** Sincroniza el local si algún cliente tiene datos de hace más de `maxAgeMs`. */
export async function syncVenueIfStale(venueId: string, maxAgeMs = SYNC_MAX_AGE_MS) {
  const threshold = new Date(Date.now() - maxAgeMs);
  const stale = await prisma.guest.findFirst({
    where: { venueId, OR: [{ statsSyncedAt: null }, { statsSyncedAt: { lt: threshold } }] },
    select: { id: true },
  });
  if (!stale) return null;
  return syncGuests(venueId);
}
