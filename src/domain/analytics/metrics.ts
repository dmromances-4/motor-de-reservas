import {
  IN_HOUSE_STATUSES,
  NOT_COMING_STATUSES,
  VISIT_FINISHED_STATUSES,
} from "@/domain/reservations/status";
import {
  CHANNEL_GROUPS,
  LEAD_TIME_BUCKETS,
  channelGroupOf,
  sourceLabel,
  type ChannelGroup,
} from "./dimensions";
import { dayOfWeekOf, WEEKDAYS_MONDAY_FIRST } from "./range";

/**
 * Fila agregada que devuelve la consulta SQL: reservas de un día local con la
 * misma combinación de estado, canal, cliente nuevo/recurrente y tramo de
 * antelación. Todos los cálculos de la analítica parten de aquí.
 */
export type FactRow = {
  /** Día local del servicio (yyyy-MM-dd). */
  date: string;
  status: string;
  source: string;
  /** Primera visita del cliente al local (sin reservas previas que no sean canceladas ni no-show). null en canceladas. */
  isNew: boolean | null;
  leadBucket: string;
  reservations: number;
  covers: number;
  leadMinutesSum: number;
  depositCents: number;
};

const notComing = new Set<string>(NOT_COMING_STATUSES);
/** Reservas ya resueltas: o vinieron (en sala o finalizadas) o no aparecieron. */
const resolved = new Set<string>([...IN_HOUSE_STATUSES, ...VISIT_FINISHED_STATUSES, "NO_SHOW"]);

export type Kpis = {
  /** Reservas no canceladas (incluye walk-ins y no-shows). */
  reservations: number;
  /** Comensales que vienen o vinieron (excluye canceladas y no-show). */
  covers: number;
  cancellations: number;
  noShows: number;
  /** Sobre reservas resueltas sin walk-ins; null si no hay base. */
  noShowRate: number | null;
  /** Sobre todas las reservas sin walk-ins; null si no hay base. */
  cancellationRate: number | null;
  /** Antelación media en horas (sin walk-ins). */
  avgLeadHours: number | null;
  avgPartySize: number | null;
  /** Cubiertos / plazas ofertadas (aforo × turnos abiertos). */
  occupancyRate: number | null;
  channelShare: Record<ChannelGroup, number>;
  channelCounts: Record<ChannelGroup, number>;
  newGuests: number;
  returningGuests: number;
  /** % de reservas de clientes nuevos sobre (nuevos + recurrentes). */
  newGuestShare: number | null;
  depositsCents: number;
};

function ratio(num: number, den: number): number | null {
  return den > 0 ? num / den : null;
}

/**
 * KPIs de un periodo. `seatCapacity` = plazas ofertadas en el periodo
 * (aforo × nº de turnos abiertos); sin él la ocupación es null.
 */
export function computeKpis(rows: readonly FactRow[], seatCapacity?: number | null): Kpis {
  let reservations = 0;
  let covers = 0;
  let partySum = 0;
  let cancellations = 0;
  let noShows = 0;
  let resolvedBookings = 0;
  let bookingsNoWalkIn = 0;
  let cancelledNoWalkIn = 0;
  let noShowNoWalkIn = 0;
  let leadMinutes = 0;
  let leadCount = 0;
  let newGuests = 0;
  let returningGuests = 0;
  let depositsCents = 0;
  const channelCounts: Record<ChannelGroup, number> = { online: 0, phone: 0, walkIn: 0 };

  for (const r of rows) {
    const walkIn = r.source === "WALK_IN";
    depositsCents += r.depositCents;

    if (!walkIn) {
      bookingsNoWalkIn += r.reservations;
      leadMinutes += r.leadMinutesSum;
      leadCount += r.reservations;
    }

    if (r.status === "CANCELLED") {
      cancellations += r.reservations;
      if (!walkIn) cancelledNoWalkIn += r.reservations;
      continue;
    }

    reservations += r.reservations;
    partySum += r.covers;
    channelCounts[channelGroupOf(r.source)] += r.reservations;
    if (!notComing.has(r.status)) covers += r.covers;
    if (r.status === "NO_SHOW") {
      noShows += r.reservations;
      if (!walkIn) noShowNoWalkIn += r.reservations;
    }
    if (!walkIn && resolved.has(r.status)) resolvedBookings += r.reservations;
    if (!walkIn && r.isNew === true) newGuests += r.reservations;
    if (!walkIn && r.isNew === false) returningGuests += r.reservations;
  }

  const channelShare = Object.fromEntries(
    CHANNEL_GROUPS.map((g) => [g, reservations > 0 ? channelCounts[g] / reservations : 0]),
  ) as Record<ChannelGroup, number>;

  return {
    reservations,
    covers,
    cancellations,
    noShows,
    noShowRate: ratio(noShowNoWalkIn, resolvedBookings),
    cancellationRate: ratio(cancelledNoWalkIn, bookingsNoWalkIn),
    avgLeadHours: leadCount > 0 ? leadMinutes / leadCount / 60 : null,
    avgPartySize: ratio(partySum, reservations),
    occupancyRate: seatCapacity ? covers / seatCapacity : null,
    channelShare,
    channelCounts,
    newGuests,
    returningGuests,
    newGuestShare: ratio(newGuests, newGuests + returningGuests),
    depositsCents,
  };
}

export type KpiKey =
  | "reservations"
  | "covers"
  | "occupancyRate"
  | "noShowRate"
  | "cancellationRate"
  | "avgLeadHours"
  | "avgPartySize"
  | "newGuestShare"
  | "depositsCents";

/** Cómo se compara y qué dirección es buena para cada KPI. */
export const KPI_META: Record<
  KpiKey,
  { label: string; kind: "count" | "rate" | "number" | "money"; higherIsBetter: boolean | null }
> = {
  reservations: { label: "Reservas", kind: "count", higherIsBetter: true },
  covers: { label: "Cubiertos", kind: "count", higherIsBetter: true },
  occupancyRate: { label: "Ocupación", kind: "rate", higherIsBetter: true },
  noShowRate: { label: "Tasa de no-show", kind: "rate", higherIsBetter: false },
  cancellationRate: { label: "Tasa de cancelación", kind: "rate", higherIsBetter: false },
  avgLeadHours: { label: "Antelación media", kind: "number", higherIsBetter: null },
  avgPartySize: { label: "Tamaño medio de grupo", kind: "number", higherIsBetter: null },
  newGuestShare: { label: "Clientes nuevos", kind: "rate", higherIsBetter: null },
  depositsCents: { label: "Depósitos cobrados", kind: "money", higherIsBetter: true },
};

export type KpiComparison = {
  key: KpiKey;
  value: number | null;
  previous: number | null;
  /**
   * Para tasas: diferencia en puntos (0.02 = +2 pp). Para el resto: variación
   * relativa (0.1 = +10 %). null si no se puede comparar.
   */
  delta: number | null;
  deltaKind: "points" | "relative";
  trend: "up" | "down" | "flat" | null;
  sentiment: "good" | "bad" | "neutral";
};

/** Umbral por debajo del cual una variación se considera "sin cambios". */
const FLAT_EPSILON = 0.005;

export function compareKpi(key: KpiKey, value: number | null, previous: number | null): KpiComparison {
  const meta = KPI_META[key];
  const deltaKind = meta.kind === "rate" ? "points" : "relative";
  let delta: number | null = null;
  if (value !== null && previous !== null) {
    if (deltaKind === "points") delta = value - previous;
    else if (previous !== 0) delta = (value - previous) / previous;
    else if (value === 0) delta = 0;
  }
  const trend =
    delta === null ? null : Math.abs(delta) < FLAT_EPSILON ? "flat" : delta > 0 ? "up" : "down";
  let sentiment: KpiComparison["sentiment"] = "neutral";
  if (trend && trend !== "flat" && meta.higherIsBetter !== null) {
    sentiment = (trend === "up") === meta.higherIsBetter ? "good" : "bad";
  }
  return { key, value, previous, delta, deltaKind, trend, sentiment };
}

export function compareKpis(current: Kpis, previous: Kpis): Record<KpiKey, KpiComparison> {
  const keys = Object.keys(KPI_META) as KpiKey[];
  return Object.fromEntries(
    keys.map((k) => [k, compareKpi(k, current[k], previous[k])]),
  ) as Record<KpiKey, KpiComparison>;
}

export type DailyPoint = {
  date: string;
  covers: number;
  reservations: number;
  noShows: number;
  cancellations: number;
};

/** Serie diaria con todos los días del rango (los vacíos a 0). */
export function dailySeries(rows: readonly FactRow[], dates: readonly string[]): DailyPoint[] {
  const map = new Map<string, DailyPoint>(
    dates.map((date) => [date, { date, covers: 0, reservations: 0, noShows: 0, cancellations: 0 }]),
  );
  for (const r of rows) {
    const p = map.get(r.date);
    if (!p) continue;
    if (r.status === "CANCELLED") {
      p.cancellations += r.reservations;
      continue;
    }
    p.reservations += r.reservations;
    if (r.status === "NO_SHOW") p.noShows += r.reservations;
    if (!notComing.has(r.status)) p.covers += r.covers;
  }
  return dates.map((d) => map.get(d)!);
}

export type WeekdayNoShow = {
  dayOfWeek: number;
  noShows: number;
  resolved: number;
  rate: number | null;
};

/** No-shows por día de la semana (lunes primero), sin walk-ins. */
export function noShowsByWeekday(rows: readonly FactRow[]): WeekdayNoShow[] {
  const acc = new Map<number, { noShows: number; resolved: number }>();
  for (const r of rows) {
    if (r.source === "WALK_IN" || !resolved.has(r.status)) continue;
    const dow = dayOfWeekOf(r.date);
    const e = acc.get(dow) ?? { noShows: 0, resolved: 0 };
    e.resolved += r.reservations;
    if (r.status === "NO_SHOW") e.noShows += r.reservations;
    acc.set(dow, e);
  }
  return WEEKDAYS_MONDAY_FIRST.map((dow) => {
    const e = acc.get(dow) ?? { noShows: 0, resolved: 0 };
    return { dayOfWeek: dow, ...e, rate: ratio(e.noShows, e.resolved) };
  });
}

export type LeadTimePoint = { key: string; label: string; short: string; reservations: number; share: number };

/** Distribución de antelación de las reservas (sin walk-ins). */
export function leadTimeDistribution(rows: readonly FactRow[]): LeadTimePoint[] {
  const acc = new Map<string, number>();
  let total = 0;
  for (const r of rows) {
    if (r.source === "WALK_IN") continue;
    acc.set(r.leadBucket, (acc.get(r.leadBucket) ?? 0) + r.reservations);
    total += r.reservations;
  }
  return LEAD_TIME_BUCKETS.map((b) => {
    const n = acc.get(b.key) ?? 0;
    return { key: b.key, label: b.label, short: b.short, reservations: n, share: total > 0 ? n / total : 0 };
  });
}

export type ChannelPoint = {
  source: string;
  label: string;
  group: ChannelGroup;
  reservations: number;
  covers: number;
  share: number;
};

/** Reservas no canceladas por canal de origen, de más a menos. */
export function channelBreakdown(rows: readonly FactRow[]): ChannelPoint[] {
  const acc = new Map<string, { reservations: number; covers: number }>();
  let total = 0;
  for (const r of rows) {
    if (r.status === "CANCELLED") continue;
    const e = acc.get(r.source) ?? { reservations: 0, covers: 0 };
    e.reservations += r.reservations;
    if (!notComing.has(r.status)) e.covers += r.covers;
    acc.set(r.source, e);
    total += r.reservations;
  }
  return [...acc.entries()]
    .map(([source, e]) => ({
      source,
      label: sourceLabel(source),
      group: channelGroupOf(source),
      ...e,
      share: total > 0 ? e.reservations / total : 0,
    }))
    .sort((a, b) => b.reservations - a.reservations || a.label.localeCompare(b.label));
}
