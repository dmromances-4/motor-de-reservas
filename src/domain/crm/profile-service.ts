import { prisma } from "@/lib/prisma";
import { computeGuestStats, type GuestStats } from "./guest-stats";
import { buildGuestTimeline, type TimelineItem } from "./timeline";
import { guestAlerts, parsePreferences, type GuestAlert, type GuestPreferences } from "./preferences";
import { syncGuests } from "./crm-sync-service";

/** Máximo de reservas que se cargan en la ficha (las KPIs usan todas vía agregados). */
const MAX_RESERVATIONS = 500;
const MAX_ITEMS = 200;

export type GuestProfileTag = {
  id: string;
  name: string;
  color: string;
  source: string;
  reason: string | null;
  autoRule: string | null;
};

export type GuestProfile = NonNullable<Awaited<ReturnType<typeof getGuestProfile>>>;

/**
 * Carga todo lo necesario para la ficha 360º. Antes recalcula los contadores
 * y las etiquetas automáticas del cliente para que la ficha sea exacta.
 */
export async function getGuestProfile(venueId: string, guestId: string, now: Date = new Date()) {
  const exists = await prisma.guest.findFirst({ where: { id: guestId, venueId }, select: { id: true } });
  if (!exists) return null;
  await syncGuests(venueId, [guestId], now);

  const guest = await prisma.guest.findFirstOrThrow({
    where: { id: guestId, venueId },
    include: {
      tagAssignments: { include: { tag: true } },
      guestNotes: {
        orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
        include: { author: { select: { name: true } } },
        take: MAX_ITEMS,
      },
      events: { orderBy: { createdAt: "desc" }, take: MAX_ITEMS },
      campaignDeliveries: {
        orderBy: { createdAt: "desc" },
        take: MAX_ITEMS,
        include: { campaign: { select: { name: true } } },
      },
    },
  });

  const reservations = await prisma.reservation.findMany({
    where: { venueId, guestId },
    orderBy: { dateTime: "desc" },
    take: MAX_RESERVATIONS,
    select: {
      id: true,
      dateTime: true,
      partySize: true,
      status: true,
      source: true,
      notes: true,
      service: { select: { name: true } },
      tables: { select: { table: { select: { name: true, zone: { select: { name: true } } } } } },
    },
  });
  const reservationIds = reservations.map((r) => r.id);

  const [notifications, reviews] = await Promise.all([
    reservationIds.length
      ? prisma.notificationLog.findMany({
          where: { venueId, reservationId: { in: reservationIds } },
          orderBy: { createdAt: "desc" },
          take: MAX_ITEMS,
        })
      : Promise.resolve([]),
    reservationIds.length
      ? prisma.review.findMany({
          where: { venueId, reservationId: { in: reservationIds } },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  const stats: GuestStats = computeGuestStats(
    reservations.map((r) => ({
      id: r.id,
      dateTime: r.dateTime,
      status: r.status,
      partySize: r.partySize,
      source: r.source,
    })),
    guest.lifetimeSpendCents,
    now,
  );

  const timeline: TimelineItem[] = buildGuestTimeline({
    reservations: reservations.map((r) => ({
      id: r.id,
      dateTime: r.dateTime,
      partySize: r.partySize,
      status: r.status,
      source: r.source,
      notes: r.notes,
      serviceName: r.service?.name ?? null,
    })),
    notes: guest.guestNotes.map((n) => ({
      id: n.id,
      body: n.body,
      pinned: n.pinned,
      createdAt: n.createdAt,
      authorName: n.author?.name ?? null,
    })),
    notifications,
    reviews,
    deliveries: guest.campaignDeliveries.map((d) => ({
      id: d.id,
      campaignName: d.campaign.name,
      channel: d.channel,
      status: d.status,
      createdAt: d.createdAt,
      sentAt: d.sentAt,
    })),
    events: guest.events,
  });

  // Zona habitual según las mesas en las que se ha sentado (dato útil si no hay preferencia).
  const zoneCount = new Map<string, number>();
  for (const r of reservations) {
    for (const t of r.tables) {
      const z = t.table.zone?.name;
      if (z) zoneCount.set(z, (zoneCount.get(z) ?? 0) + 1);
    }
  }
  const usualZone = [...zoneCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const tags: GuestProfileTag[] = guest.tagAssignments
    .map((a) => ({
      id: a.tag.id,
      name: a.tag.name,
      color: a.tag.color,
      source: a.source,
      reason: a.reason,
      autoRule: a.tag.autoRule,
    }))
    .sort((a, b) => Number(!!b.autoRule) - Number(!!a.autoRule) || a.name.localeCompare(b.name));

  const preferences: GuestPreferences = parsePreferences(guest.preferences);
  const pinnedNotes = guest.guestNotes.filter((n) => n.pinned).map((n) => n.body);
  const alerts: GuestAlert[] = guestAlerts(
    {
      preferences,
      allergies: guest.allergies,
      isVip: guest.isVip,
      autoVip: tags.some((t) => t.autoRule === "VIP"),
      birthday: guest.birthday,
      anniversary: guest.anniversary,
      noShowCount: stats.noShows,
      pinnedNotes,
    },
    stats.nextReservation?.dateTime ?? now,
  );

  return {
    guest,
    tags,
    stats,
    timeline,
    preferences,
    alerts,
    usualZone,
    notes: guest.guestNotes,
  };
}
