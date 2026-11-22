import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { leadBucketCaseSql } from "./dimensions";
import {
  channelBreakdown,
  compareKpis,
  computeKpis,
  dailySeries,
  leadTimeDistribution,
  noShowsByWeekday,
  type FactRow,
} from "./metrics";
import { countServiceSessions, occupancyHeatmap, venueSeatCapacity, type SlotRow } from "./occupancy";
import { enumerateDates, type AnalyticsRange, type DateRange } from "./range";

/**
 * Carga de la analítica. Las agregaciones se hacen en PostgreSQL (GROUP BY por
 * día local, estado, canal, cliente nuevo y tramo de antelación), así la app
 * recibe unos cientos de filas aunque el periodo tenga miles de reservas. Los
 * cálculos viven en funciones puras (metrics.ts, occupancy.ts) con tests.
 */

type RawFact = {
  date: string;
  status: string;
  source: string;
  is_new: boolean | null;
  lead_bucket: string;
  reservations: bigint | number;
  covers: bigint | number | null;
  lead_minutes: number | string | null;
  deposit_cents: bigint | number | null;
};

const num = (v: bigint | number | string | null | undefined) => Number(v ?? 0);

/** Minutos de antelación (creación → servicio), nunca negativos. */
const LEAD_MINUTES_SQL = `GREATEST(0, EXTRACT(EPOCH FROM (r."dateTime" - r."createdAt")) / 60)`;
const LEAD_BUCKET_SQL = Prisma.raw(leadBucketCaseSql(LEAD_MINUTES_SQL));

export async function loadFactRows(
  venueId: string,
  timezone: string,
  bounds: { start: Date; end: Date },
): Promise<FactRow[]> {
  const rows = await prisma.$queryRaw<RawFact[]>(Prisma.sql`
    SELECT
      to_char((r."dateTime" AT TIME ZONE 'UTC') AT TIME ZONE ${timezone}, 'YYYY-MM-DD') AS date,
      r.status::text AS status,
      r.source::text AS source,
      CASE WHEN r.status = 'CANCELLED' THEN NULL ELSE NOT EXISTS (
        SELECT 1 FROM "Reservation" p
        WHERE p."guestId" = r."guestId" AND p."venueId" = r."venueId"
          AND p.status NOT IN ('CANCELLED', 'NO_SHOW')
          AND p."dateTime" < r."dateTime"
      ) END AS is_new,
      ${LEAD_BUCKET_SQL} AS lead_bucket,
      COUNT(*) AS reservations,
      SUM(r."partySize") AS covers,
      SUM(${Prisma.raw(LEAD_MINUTES_SQL)}) AS lead_minutes,
      SUM(CASE WHEN r."depositStatus" = 'PAID' THEN COALESCE(r."depositAmountCents", 0) ELSE 0 END) AS deposit_cents
    FROM "Reservation" r
    WHERE r."venueId" = ${venueId}
      AND r."dateTime" >= ${bounds.start} AND r."dateTime" < ${bounds.end}
    GROUP BY 1, 2, 3, 4, 5
  `);
  return rows.map((r) => ({
    date: r.date,
    status: r.status,
    source: r.source,
    isNew: r.is_new,
    leadBucket: r.lead_bucket,
    reservations: num(r.reservations),
    covers: num(r.covers),
    leadMinutesSum: num(r.lead_minutes),
    depositCents: num(r.deposit_cents),
  }));
}

type RawSlot = { dow: number; start_minute: number; duration: number; covers: bigint | number };

export async function loadSlotRows(
  venueId: string,
  timezone: string,
  bounds: { start: Date; end: Date },
): Promise<SlotRow[]> {
  const rows = await prisma.$queryRaw<RawSlot[]>(Prisma.sql`
    WITH l AS (
      SELECT (r."dateTime" AT TIME ZONE 'UTC') AT TIME ZONE ${timezone} AS t,
             r."durationMinutes" AS duration, r."partySize" AS pax
      FROM "Reservation" r
      WHERE r."venueId" = ${venueId}
        AND r."dateTime" >= ${bounds.start} AND r."dateTime" < ${bounds.end}
        AND r.status NOT IN ('CANCELLED', 'NO_SHOW')
    )
    SELECT EXTRACT(DOW FROM t)::int AS dow,
           (EXTRACT(HOUR FROM t) * 60 + EXTRACT(MINUTE FROM t))::int AS start_minute,
           duration, SUM(pax) AS covers
    FROM l GROUP BY 1, 2, 3
  `);
  return rows.map((r) => ({
    dayOfWeek: Number(r.dow),
    startMinute: Number(r.start_minute),
    durationMinutes: Number(r.duration),
    covers: num(r.covers),
  }));
}

/** Plazas ofertadas por turno y nº de turnos abiertos del periodo (con cierres). */
async function loadCapacity(venueId: string, ranges: DateRange[]) {
  const from = ranges.map((r) => r.from).sort()[0];
  const to = ranges.map((r) => r.to).sort().at(-1)!;
  const [venue, closures] = await Promise.all([
    prisma.venue.findUniqueOrThrow({
      where: { id: venueId },
      select: {
        capacityMode: true,
        totalCapacity: true,
        services: {
          where: { isActive: true },
          select: { id: true, schedules: { select: { dayOfWeek: true, isActive: true } } },
        },
        zones: { select: { tables: { select: { maxCapacity: true, status: true } } } },
      },
    }),
    prisma.closureException.findMany({
      where: {
        venueId,
        type: { in: ["CLOSED", "HOLIDAY"] },
        date: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) },
      },
      select: { date: true, serviceId: true },
    }),
  ]);
  const closedDates = new Set<string>();
  const closedServiceDates = new Set<string>();
  for (const c of closures) {
    const d = c.date.toISOString().slice(0, 10);
    if (c.serviceId) closedServiceDates.add(`${d}|${c.serviceId}`);
    else closedDates.add(d);
  }
  const seats = venueSeatCapacity({
    capacityMode: venue.capacityMode,
    totalCapacity: venue.totalCapacity,
    tables: venue.zones.flatMap((z) => z.tables),
  });
  const offered = (range: DateRange) =>
    seats * countServiceSessions(enumerateDates(range.from, range.to), venue.services, closedDates, closedServiceDates);
  return { seats, offered };
}

export type AnalyticsReport = Awaited<ReturnType<typeof loadAnalyticsReport>>;

export async function loadAnalyticsReport(venueId: string, timezone: string, range: AnalyticsRange) {
  const [rows, prevRows, slots, capacity] = await Promise.all([
    loadFactRows(venueId, timezone, range.bounds),
    loadFactRows(venueId, timezone, range.previousBounds),
    loadSlotRows(venueId, timezone, range.bounds),
    loadCapacity(venueId, [range, range.previous]),
  ]);
  const dates = enumerateDates(range.from, range.to);
  const prevDates = enumerateDates(range.previous.from, range.previous.to);
  const current = computeKpis(rows, capacity.offered(range));
  const previous = computeKpis(prevRows, capacity.offered(range.previous));
  return {
    current,
    previous,
    kpis: compareKpis(current, previous),
    daily: dailySeries(rows, dates),
    previousDaily: dailySeries(prevRows, prevDates),
    channels: channelBreakdown(rows),
    noShowWeekday: noShowsByWeekday(rows),
    leadTime: leadTimeDistribution(rows),
    heatmap: occupancyHeatmap({ rows: slots, dates, capacity: capacity.seats }),
    seats: capacity.seats,
    hasData: rows.length > 0,
  };
}
