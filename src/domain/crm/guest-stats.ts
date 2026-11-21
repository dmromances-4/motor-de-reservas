import {
  ACTIVE_RESERVATION_STATUSES,
  IN_HOUSE_STATUSES,
  VISIT_FINISHED_STATUSES,
} from "@/domain/reservations/status";

/**
 * KPIs de un cliente calculados desde sus reservas (fuente de verdad) y el
 * gasto acumulado del TPV (`Guest.lifetimeSpendCents`).
 *
 * - Visita = reserva finalizada (RELEASED/COMPLETED) o con el cliente en sala.
 * - Próxima visita = reserva activa futura (no en sala).
 */

const VISIT_STATUSES: readonly string[] = [...VISIT_FINISHED_STATUSES, ...IN_HOUSE_STATUSES];
const UPCOMING_STATUSES: readonly string[] = ACTIVE_RESERVATION_STATUSES.filter(
  (s) => !(IN_HOUSE_STATUSES as readonly string[]).includes(s),
);

export function isVisitStatus(status: string): boolean {
  return VISIT_STATUSES.includes(status);
}

export const SOURCE_LABELS: Record<string, string> = {
  WIDGET: "Web / widget",
  PHONE: "Teléfono",
  WALK_IN: "Sin reserva",
  MARKETPLACE: "Marketplace",
  GOOGLE: "Google",
  OPENTABLE: "OpenTable",
  THEFORK: "TheFork",
  INSTAGRAM: "Instagram",
};

export type StatsReservation = {
  id: string;
  dateTime: Date;
  status: string;
  partySize: number;
  source: string;
};

export type GuestStats = {
  visits: number;
  noShows: number;
  cancellations: number;
  /** Reservas totales (todas, incluidas canceladas). */
  reservations: number;
  avgPartySize: number | null;
  totalSpendCents: number;
  /** Ticket medio por visita (null si no hay datos de TPV). */
  avgTicketCents: number | null;
  firstVisitAt: Date | null;
  lastVisitAt: Date | null;
  nextReservation: { id: string; dateTime: Date; partySize: number; status: string } | null;
  preferredSource: string | null;
  /** % de reservas que acabaron en no-show (sobre reservas no canceladas pasadas). */
  noShowRate: number | null;
};

export function computeGuestStats(
  reservations: StatsReservation[],
  lifetimeSpendCents: number,
  now: Date = new Date(),
): GuestStats {
  let visits = 0;
  let noShows = 0;
  let cancellations = 0;
  let partySum = 0;
  let firstVisitAt: Date | null = null;
  let lastVisitAt: Date | null = null;
  let next: StatsReservation | null = null;
  const sourceCount = new Map<string, number>();

  for (const r of reservations) {
    if (r.status === "CANCELLED") {
      cancellations++;
      continue;
    }
    sourceCount.set(r.source, (sourceCount.get(r.source) ?? 0) + 1);
    if (r.status === "NO_SHOW") {
      noShows++;
    } else if (isVisitStatus(r.status)) {
      visits++;
      partySum += r.partySize;
      if (!firstVisitAt || r.dateTime < firstVisitAt) firstVisitAt = r.dateTime;
      if (!lastVisitAt || r.dateTime > lastVisitAt) lastVisitAt = r.dateTime;
    } else if (UPCOMING_STATUSES.includes(r.status) && r.dateTime >= now) {
      if (!next || r.dateTime < next.dateTime) next = r;
    }
  }

  let preferredSource: string | null = null;
  let best = 0;
  for (const [source, count] of sourceCount) {
    if (count > best) {
      best = count;
      preferredSource = source;
    }
  }

  const spend = Math.max(0, lifetimeSpendCents);
  const decided = visits + noShows;
  return {
    visits,
    noShows,
    cancellations,
    reservations: reservations.length,
    avgPartySize: visits ? Math.round((partySum / visits) * 10) / 10 : null,
    totalSpendCents: spend,
    avgTicketCents: spend > 0 && visits > 0 ? Math.round(spend / visits) : null,
    firstVisitAt,
    lastVisitAt,
    nextReservation: next
      ? { id: next.id, dateTime: next.dateTime, partySize: next.partySize, status: next.status }
      : null,
    preferredSource,
    noShowRate: decided ? Math.round((noShows / decided) * 100) : null,
  };
}

/** Fila de `groupBy(["guestId","status"])` con _count, _min y _max de dateTime. */
export type StatusAggregateRow = {
  guestId: string;
  status: string;
  _count: { _all: number };
  _min: { dateTime: Date | null };
  _max: { dateTime: Date | null };
};

export type AggregateStats = {
  visits: number;
  noShows: number;
  cancellations: number;
  firstVisitAt: Date | null;
  lastVisitAt: Date | null;
};

/** Agrega los contadores por cliente a partir del groupBy de reservas. */
export function statsFromAggregates(rows: StatusAggregateRow[]): Map<string, AggregateStats> {
  const map = new Map<string, AggregateStats>();
  for (const r of rows) {
    const e = map.get(r.guestId) ?? {
      visits: 0,
      noShows: 0,
      cancellations: 0,
      firstVisitAt: null,
      lastVisitAt: null,
    };
    if (r.status === "CANCELLED") e.cancellations += r._count._all;
    else if (r.status === "NO_SHOW") e.noShows += r._count._all;
    else if (isVisitStatus(r.status)) {
      e.visits += r._count._all;
      const min = r._min.dateTime;
      const max = r._max.dateTime;
      if (min && (!e.firstVisitAt || min < e.firstVisitAt)) e.firstVisitAt = min;
      if (max && (!e.lastVisitAt || max > e.lastVisitAt)) e.lastVisitAt = max;
    }
    map.set(r.guestId, e);
  }
  return map;
}

export function formatCents(cents: number, currency = "EUR"): string {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency }).format(cents / 100);
}
