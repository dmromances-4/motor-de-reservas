import { fromZonedTime } from "date-fns-tz";
import {
  ACTIVE_RESERVATION_STATUSES,
  IN_HOUSE_STATUSES,
  NOT_COMING_STATUSES,
  effectiveStatus,
} from "@/domain/reservations/status";
import { computeServiceOccupancy, type ServiceOccupancy } from "@/domain/reservations/occupancy";
import type { GuestAlert } from "@/domain/crm/preferences";

/**
 * "Resumen de hoy" del panel: qué turno está en curso, quién llega, quién está
 * sentado y qué requiere atención. Todo puro: la página solo carga datos.
 */

export type TodayService = {
  id: string;
  name: string;
  sortOrder: number;
  /** Horario de hoy ("HH:mm") o null si hoy no abre. */
  openTime: string | null;
  closeTime: string | null;
};

export type TodayReservation = {
  id: string;
  serviceId: string;
  dateTime: Date;
  durationMinutes: number;
  partySize: number;
  status: string;
  source: string;
  guestName: string;
  /** Alergias de la reserva o, si no hay, las del cliente. */
  allergies: string | null;
  isVip: boolean;
  tableIds: string[];
  tableNames: string[];
  reconfirmedAt: Date | null;
  /** Avisos del CRM (`loadGuestAlerts`): alergias, intolerancias, VIP… */
  guestAlerts?: readonly GuestAlert[];
};

export type TodayTable = { id: string; name: string; maxCapacity: number; status?: string };

export type AlertKind =
  | "overbooking"
  | "tableConflict"
  | "unassigned"
  | "notReconfirmed"
  | "allergy"
  | "vip";

export type AlertSeverity = "critical" | "warning" | "info";

export type TodayAlert = {
  kind: AlertKind;
  severity: AlertSeverity;
  title: string;
  detail: string;
  reservationIds: string[];
};

export type ServiceWindow = TodayService & {
  start: Date | null;
  end: Date | null;
  state: "done" | "current" | "upcoming" | "closed";
  occupancy: ServiceOccupancy | null;
  /** Pico de comensales simultáneos del turno y cuándo ocurre. */
  peakCovers: number;
  peakAt: Date | null;
};

export type TodaySummary = {
  services: ServiceWindow[];
  currentServiceId: string | null;
  nextServiceId: string | null;
  capacity: number;
  arrivalsNextHour: (TodayReservation & { displayStatus: string })[];
  lateNow: (TodayReservation & { displayStatus: string })[];
  inHouse: { reservations: number; covers: number; tables: number };
  remainingToday: { reservations: number; covers: number };
  alerts: TodayAlert[];
};

const active = new Set<string>(ACTIVE_RESERVATION_STATUSES);
const inHouse = new Set<string>(IN_HOUSE_STATUSES);
const notComing = new Set<string>(NOT_COMING_STATUSES);
/** Aún por llegar: activas que no están en sala. */
const expected = new Set<string>(["GROUP_REQUESTED", "PENDING", "CONFIRMED", "LATE"]);

const SLOT_MS = 15 * 60_000;
const SEVERITY_ORDER: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };

function endOf(r: { dateTime: Date; durationMinutes: number }): number {
  return r.dateTime.getTime() + r.durationMinutes * 60_000;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Ventana UTC de un horario "HH:mm" de hoy; cierre ≤ apertura = pasa medianoche. */
function serviceWindow(today: string, tz: string, open: string, close: string) {
  const start = fromZonedTime(`${today}T${open}:00`, tz);
  let end = fromZonedTime(`${today}T${close}:00`, tz);
  if (end.getTime() <= start.getTime()) end = new Date(end.getTime() + 24 * 3_600_000);
  return { start, end };
}

/**
 * Pico de comensales simultáneos (reservas activas) muestreando cada 15 min.
 * Las reservas liberadas o canceladas ya no ocupan.
 */
export function peakConcurrentCovers(
  reservations: readonly Pick<TodayReservation, "dateTime" | "durationMinutes" | "partySize" | "status">[],
): { covers: number; at: Date | null } {
  const occupying = reservations.filter((r) => active.has(r.status));
  if (occupying.length === 0) return { covers: 0, at: null };
  const starts = occupying.map((r) => r.dateTime.getTime());
  const from = Math.floor(Math.min(...starts) / SLOT_MS) * SLOT_MS;
  const to = Math.max(...occupying.map(endOf));
  let best = { covers: 0, at: null as Date | null };
  for (let t = from; t < to; t += SLOT_MS) {
    const covers = occupying
      .filter((r) => r.dateTime.getTime() <= t && endOf(r) > t)
      .reduce((s, r) => s + r.partySize, 0);
    if (covers > best.covers) best = { covers, at: new Date(t) };
  }
  return best;
}

/** Pares de reservas activas que comparten mesa y se solapan en el tiempo. */
export function findTableConflicts(
  reservations: readonly Pick<TodayReservation, "id" | "dateTime" | "durationMinutes" | "status" | "tableIds" | "tableNames">[],
): { tableName: string; reservationIds: [string, string] }[] {
  const occupying = reservations.filter((r) => active.has(r.status));
  const out: { tableName: string; reservationIds: [string, string] }[] = [];
  for (let i = 0; i < occupying.length; i++) {
    for (let j = i + 1; j < occupying.length; j++) {
      const a = occupying[i];
      const b = occupying[j];
      const overlap = a.dateTime.getTime() < endOf(b) && b.dateTime.getTime() < endOf(a);
      if (!overlap) continue;
      const shared = a.tableIds.findIndex((t) => b.tableIds.includes(t));
      if (shared >= 0) {
        out.push({ tableName: a.tableNames[shared] ?? "Mesa", reservationIds: [a.id, b.id] });
      }
    }
  }
  return out;
}

/**
 * Texto de alergias de una reserva: primero los avisos del CRM (alérgenos
 * estructurados + texto libre del cliente, intolerancias); si la reserva trae
 * su propio campo de alergias y no está ya incluido, se añade.
 */
export function allergyLabel(
  r: Pick<TodayReservation, "allergies" | "guestAlerts">,
): string | null {
  const parts: string[] = [];
  for (const a of r.guestAlerts ?? []) {
    if (a.kind === "allergy" || a.kind === "intolerance") parts.push(a.label);
  }
  const own = r.allergies?.trim();
  if (own && !parts.some((p) => p.toLowerCase().includes(own.toLowerCase()))) {
    parts.push(parts.length ? `Reserva: ${own}` : `Alergia: ${own}`);
  }
  return parts.length ? parts.join(" · ") : null;
}

export function buildTodaySummary(params: {
  now: Date;
  today: string;
  timezone: string;
  services: readonly TodayService[];
  reservations: readonly TodayReservation[];
  capacityMode: string;
  totalCapacity: number;
  tables: readonly TodayTable[];
  reconfirmationEnabled: boolean;
  lateGraceMinutes?: number;
}): TodaySummary {
  const { now, timezone: tz } = params;
  const nowMs = now.getTime();

  const occupancy = computeServiceOccupancy({
    services: params.services.map((s) => ({
      id: s.id,
      name: s.name,
      sortOrder: s.sortOrder,
      openToday: s.openTime !== null,
    })),
    reservations: params.reservations.map((r) => ({
      serviceId: r.serviceId,
      partySize: r.partySize,
      status: r.status,
      tableIds: r.tableIds,
    })),
    capacityMode: params.capacityMode,
    totalCapacity: params.totalCapacity,
    tables: params.tables.map((t) => ({ id: t.id, maxCapacity: t.maxCapacity, status: t.status })),
  });
  const capacity =
    occupancy[0]?.capacity ??
    (params.capacityMode === "tables" && params.tables.some((t) => t.status !== "BLOCKED")
      ? params.tables.filter((t) => t.status !== "BLOCKED").reduce((s, t) => s + t.maxCapacity, 0)
      : params.totalCapacity);

  const services: ServiceWindow[] = [...params.services]
    .sort((a, b) => a.sortOrder - b.sortOrder || (a.openTime ?? "").localeCompare(b.openTime ?? ""))
    .map((s) => {
      const win =
        s.openTime && s.closeTime ? serviceWindow(params.today, tz, s.openTime, s.closeTime) : null;
      const own = params.reservations.filter((r) => r.serviceId === s.id);
      // El turno "dura" hasta que cierra o hasta que se va la última mesa.
      const lastEnd = Math.max(0, ...own.filter((r) => active.has(r.status)).map(endOf));
      let state: ServiceWindow["state"] = "closed";
      if (win) {
        const effectiveEnd = Math.max(win.end.getTime(), lastEnd);
        state =
          nowMs < win.start.getTime() ? "upcoming" : nowMs < effectiveEnd ? "current" : "done";
      } else if (own.some((r) => !notComing.has(r.status))) {
        state = own.some((r) => active.has(r.status)) ? "current" : "done";
      }
      const peak = peakConcurrentCovers(own);
      return {
        ...s,
        start: win?.start ?? null,
        end: win?.end ?? null,
        state,
        occupancy: occupancy.find((o) => o.serviceId === s.id) ?? null,
        peakCovers: peak.covers,
        peakAt: peak.at,
      };
    })
    .filter((s) => s.state !== "closed" || s.occupancy !== null);

  const current = services.find((s) => s.state === "current") ?? null;
  const next = services.find((s) => s.state === "upcoming") ?? null;

  const grace = params.lateGraceMinutes;
  const withDisplay = params.reservations.map((r) => ({
    ...r,
    displayStatus: effectiveStatus(r, now, grace),
  }));

  const hourAhead = nowMs + 60 * 60_000;
  const arrivalsNextHour = withDisplay
    .filter(
      (r) =>
        expected.has(r.status) &&
        r.dateTime.getTime() >= nowMs &&
        r.dateTime.getTime() <= hourAhead,
    )
    .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
  const lateNow = withDisplay
    .filter((r) => expected.has(r.status) && r.displayStatus === "LATE")
    .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());

  const seated = params.reservations.filter((r) => inHouse.has(r.status));
  const inHouseTables = new Set(seated.flatMap((r) => r.tableIds));
  const remaining = params.reservations.filter((r) => expected.has(r.status));

  const alerts: TodayAlert[] = [];

  for (const s of services) {
    if (capacity > 0 && s.peakCovers > capacity) {
      alerts.push({
        kind: "overbooking",
        severity: "critical",
        title: `Sobre-ocupación en ${s.name}`,
        detail: `Pico de ${s.peakCovers} comensales a la vez para un aforo de ${capacity}.`,
        reservationIds: [],
      });
    }
  }

  for (const c of findTableConflicts(params.reservations)) {
    alerts.push({
      kind: "tableConflict",
      severity: "critical",
      title: `${c.tableName} asignada dos veces`,
      detail: "Dos reservas activas se solapan en la misma mesa.",
      reservationIds: c.reservationIds,
    });
  }

  const upcomingActive = params.reservations.filter(
    (r) => expected.has(r.status) && endOf(r) > nowMs,
  );

  if (params.tables.length > 0) {
    const unassigned = params.reservations.filter(
      (r) => active.has(r.status) && r.tableIds.length === 0 && endOf(r) > nowMs,
    );
    if (unassigned.length > 0) {
      alerts.push({
        kind: "unassigned",
        severity: "warning",
        title: `${plural(unassigned.length, "reserva", "reservas")} sin mesa`,
        detail: `${plural(unassigned.reduce((s, r) => s + r.partySize, 0), "comensal", "comensales")} aún sin mesa asignada.`,
        reservationIds: unassigned.map((r) => r.id),
      });
    }
  }

  if (params.reconfirmationEnabled) {
    const notReconfirmed = upcomingActive.filter(
      (r) => (r.status === "PENDING" || r.status === "CONFIRMED") && !r.reconfirmedAt && r.source !== "WALK_IN",
    );
    if (notReconfirmed.length > 0) {
      alerts.push({
        kind: "notReconfirmed",
        severity: "warning",
        title: `${plural(notReconfirmed.length, "reserva", "reservas")} sin reconfirmar`,
        detail: "No han respondido al recordatorio de reconfirmación.",
        reservationIds: notReconfirmed.map((r) => r.id),
      });
    }
  }

  const comingToday = params.reservations.filter((r) => !notComing.has(r.status) && endOf(r) > nowMs);
  const withAllergies = comingToday
    .map((r) => ({ r, label: allergyLabel(r) }))
    .filter((x): x is { r: TodayReservation; label: string } => x.label !== null);
  if (withAllergies.length > 0) {
    alerts.push({
      kind: "allergy",
      severity: "warning",
      title: `${plural(withAllergies.length, "reserva", "reservas")} con alergias o intolerancias`,
      detail:
        withAllergies
          .slice(0, 3)
          .map((x) => `${x.r.guestName}: ${x.label}`)
          .join(" · ") + (withAllergies.length > 3 ? " …" : ""),
      reservationIds: withAllergies.map((x) => x.r.id),
    });
  }

  const vips = comingToday.filter((r) => r.isVip || r.guestAlerts?.some((a) => a.kind === "vip"));
  if (vips.length > 0) {
    alerts.push({
      kind: "vip",
      severity: "info",
      title: `${plural(vips.length, "cliente VIP viene", "clientes VIP vienen")} hoy`,
      detail: vips.slice(0, 4).map((r) => r.guestName).join(", ") + (vips.length > 4 ? " …" : ""),
      reservationIds: vips.map((r) => r.id),
    });
  }

  alerts.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  return {
    services,
    currentServiceId: current?.id ?? null,
    nextServiceId: next?.id ?? null,
    capacity,
    arrivalsNextHour,
    lateNow,
    inHouse: {
      reservations: seated.length,
      covers: seated.reduce((s, r) => s + r.partySize, 0),
      tables: inHouseTables.size,
    },
    remainingToday: {
      reservations: remaining.length,
      covers: remaining.reduce((s, r) => s + r.partySize, 0),
    },
    alerts,
  };
}
