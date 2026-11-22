import { prisma } from "@/lib/prisma";
import { loadGuestAlerts } from "@/domain/crm/crm-service";
import { buildTodaySummary, type TodayReservation, type TodayService } from "./today";
import { addDaysToDate, dayOfWeekOf, localRangeBounds, localToday } from "./range";

/**
 * Datos del "Resumen de hoy": reservas del día local, horario de hoy (con
 * excepciones), avisos del CRM, solicitudes de grupo pendientes (cualquier
 * fecha) y últimas reservas entrantes.
 */
export async function loadTodayOverview(venueId: string, now: Date = new Date()) {
  const venue = await prisma.venue.findUniqueOrThrow({
    where: { id: venueId },
    select: {
      id: true,
      name: true,
      slug: true,
      timezone: true,
      capacityMode: true,
      totalCapacity: true,
      communicationSettings: { select: { reconfirmationEnabled: true } },
      services: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          sortOrder: true,
          schedules: { select: { dayOfWeek: true, openTime: true, closeTime: true, isActive: true } },
        },
      },
      zones: { select: { tables: { select: { id: true, name: true, maxCapacity: true, status: true } } } },
    },
  });
  const tz = venue.timezone;
  const today = localToday(now, tz);
  const dow = dayOfWeekOf(today);
  const bounds = localRangeBounds({ from: today, to: today }, tz);

  const [rows, exceptions, pendingGroups, recent] = await Promise.all([
    prisma.reservation.findMany({
      where: { venueId, dateTime: { gte: bounds.start, lt: bounds.end } },
      select: {
        id: true,
        serviceId: true,
        guestId: true,
        dateTime: true,
        durationMinutes: true,
        partySize: true,
        status: true,
        source: true,
        allergies: true,
        reconfirmedAt: true,
        guest: { select: { firstName: true, lastName: true, isVip: true } },
        tables: { select: { table: { select: { id: true, name: true } } } },
      },
      orderBy: { dateTime: "asc" },
    }),
    prisma.closureException.findMany({
      where: { venueId, date: new Date(`${today}T00:00:00Z`) },
      select: { type: true, serviceId: true, openTime: true, closeTime: true },
    }),
    prisma.reservation.findMany({
      where: { venueId, status: "GROUP_REQUESTED", dateTime: { gte: bounds.start } },
      select: {
        id: true,
        dateTime: true,
        partySize: true,
        guest: { select: { firstName: true, lastName: true } },
      },
      orderBy: { dateTime: "asc" },
      take: 6,
    }),
    prisma.reservation.findMany({
      where: { venueId },
      select: {
        id: true,
        createdAt: true,
        dateTime: true,
        partySize: true,
        status: true,
        source: true,
        guest: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  const pendingGroupCount =
    pendingGroups.length < 6
      ? pendingGroups.length
      : await prisma.reservation.count({
          where: { venueId, status: "GROUP_REQUESTED", dateTime: { gte: bounds.start } },
        });

  const alerts = await loadGuestAlerts(
    venueId,
    rows.map((r) => ({ guestId: r.guestId, at: r.dateTime })),
  );

  // Horario de hoy: excepción del día (cierre / horario especial) o semanal.
  const dayClosed = exceptions.some((e) => !e.serviceId && (e.type === "CLOSED" || e.type === "HOLIDAY"));
  const services: TodayService[] = venue.services.map((s) => {
    const ex =
      exceptions.find((e) => e.serviceId === s.id) ?? exceptions.find((e) => !e.serviceId);
    const weekly = s.schedules.find((d) => d.dayOfWeek === dow && d.isActive);
    let openTime: string | null = weekly?.openTime ?? null;
    let closeTime: string | null = weekly?.closeTime ?? null;
    if (dayClosed || (ex && (ex.type === "CLOSED" || ex.type === "HOLIDAY"))) {
      openTime = closeTime = null;
    } else if (ex?.openTime && ex.closeTime) {
      openTime = ex.openTime;
      closeTime = ex.closeTime;
    }
    return { id: s.id, name: s.name, sortOrder: s.sortOrder, openTime, closeTime };
  });

  const reservations: TodayReservation[] = rows.map((r) => ({
    id: r.id,
    serviceId: r.serviceId,
    dateTime: r.dateTime,
    durationMinutes: r.durationMinutes,
    partySize: r.partySize,
    status: r.status,
    source: r.source,
    guestName: `${r.guest.firstName} ${r.guest.lastName ?? ""}`.trim(),
    allergies: r.allergies,
    isVip: r.guest.isVip,
    tableIds: r.tables.map((t) => t.table.id),
    tableNames: r.tables.map((t) => t.table.name),
    reconfirmedAt: r.reconfirmedAt,
    guestAlerts: alerts.get(r.guestId) ?? [],
  }));

  const summary = buildTodaySummary({
    now,
    today,
    timezone: tz,
    services,
    reservations,
    capacityMode: venue.capacityMode,
    totalCapacity: venue.totalCapacity,
    tables: venue.zones.flatMap((z) => z.tables),
    reconfirmationEnabled: venue.communicationSettings?.reconfirmationEnabled ?? false,
  });

  const name = (g: { firstName: string; lastName: string | null }) =>
    `${g.firstName} ${g.lastName ?? ""}`.trim();

  return {
    venue: { id: venue.id, name: venue.name, slug: venue.slug, timezone: tz },
    today,
    tomorrow: addDaysToDate(today, 1),
    summary,
    reservationsById: new Map(reservations.map((r) => [r.id, r])),
    pendingGroups: {
      count: pendingGroupCount,
      items: pendingGroups.map((g) => ({
        id: g.id,
        dateTime: g.dateTime,
        partySize: g.partySize,
        guestName: name(g.guest),
      })),
    },
    recent: recent.map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      dateTime: r.dateTime,
      partySize: r.partySize,
      status: r.status,
      source: r.source,
      guestName: name(r.guest),
    })),
  };
}

export type TodayOverview = Awaited<ReturnType<typeof loadTodayOverview>>;
