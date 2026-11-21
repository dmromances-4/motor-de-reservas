/**
 * Estado en vivo de una mesa a partir de sus reservas del día. Puro: lo usa
 * la API del mapa en vivo y se prueba sin base de datos.
 *
 * Colores: si la mesa tiene una reserva vigente, se pinta con el color del
 * estado (efectivo) de esa reserva según `reservations/status.ts`.
 */
import {
  DEFAULT_LATE_GRACE_MINUTES,
  effectiveStatus,
  isActiveStatus,
} from "@/domain/reservations/status";

/** Antelación con la que una reserva próxima "reclama" la mesa. */
export const IMMINENT_MINUTES = 30;

export type LiveTableState = "FREE" | "RESERVED" | "OCCUPIED" | "BLOCKED";

export type LiveReservationInput = {
  id: string;
  status: string;
  dateTime: Date;
  durationMinutes: number;
  /** Momento en que se sentó (historial de estados); si falta, la hora reservada. */
  seatedAt?: Date | null;
};

export type TableLiveInfo<R extends LiveReservationInput> = {
  state: LiveTableState;
  current?: R & { displayStatus: string };
  next?: R & { displayStatus: string };
  /** Minutos sentados (solo con la mesa ocupada). */
  seatedMinutes?: number;
  /** Ocupada más allá de la duración prevista de la reserva. */
  overtime: boolean;
  /** Reservas activas restantes del día en esta mesa (incluida la actual). */
  upcomingCount: number;
};

const IN_HOUSE = new Set(["ARRIVED", "SEATED"]);

export function computeTableLiveState<R extends LiveReservationInput>(params: {
  blocked: boolean;
  reservations: R[];
  now: Date;
  bufferMinutes: number;
  graceMinutes?: number;
}): TableLiveInfo<R> {
  const { now, bufferMinutes } = params;
  const grace = params.graceMinutes ?? DEFAULT_LATE_GRACE_MINUTES;
  const active = params.reservations
    .filter((r) => isActiveStatus(r.status))
    .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());

  const withDisplay = (r: R) => ({ ...r, displayStatus: effectiveStatus(r, now, grace) });

  const inHouse =
    active.find((r) => r.status === "SEATED") ??
    active.find((r) => IN_HOUSE.has(r.status));

  const claiming = inHouse
    ? undefined
    : active.find((r) => {
        const start = r.dateTime.getTime() - IMMINENT_MINUTES * 60_000;
        const end =
          r.dateTime.getTime() + (r.durationMinutes + bufferMinutes) * 60_000;
        return now.getTime() >= start && now.getTime() < end;
      });

  const current = inHouse ?? claiming;
  const next = active.find(
    (r) => r !== current && r.dateTime.getTime() > now.getTime() && !IN_HOUSE.has(r.status),
  );

  let state: LiveTableState;
  if (inHouse?.status === "SEATED") state = "OCCUPIED";
  else if (params.blocked) state = "BLOCKED";
  else if (current) state = "RESERVED";
  else state = "FREE";

  let seatedMinutes: number | undefined;
  let overtime = false;
  if (inHouse?.status === "SEATED") {
    const since = inHouse.seatedAt ?? inHouse.dateTime;
    seatedMinutes = Math.max(0, Math.floor((now.getTime() - since.getTime()) / 60_000));
    overtime = seatedMinutes > inHouse.durationMinutes;
  }

  const upcomingCount = active.filter(
    (r) => r === current || r.dateTime.getTime() > now.getTime(),
  ).length;

  return {
    state,
    current: current ? withDisplay(current) : undefined,
    next: next ? withDisplay(next) : undefined,
    seatedMinutes,
    overtime,
    upcomingCount,
  };
}

/** "45 min" / "1 h 20 min". */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}

export type ServiceWindowInput = {
  id: string;
  schedules: Array<{
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    isActive: boolean;
  }>;
};

/** Margen antes de la apertura en el que un turno ya se considera "en curso". */
export const SERVICE_LEAD_MINUTES = 60;

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

/**
 * Turno que toca en un instante (hora local del local, `localMinutes` desde
 * medianoche, `dayOfWeek` 0 = domingo). Devuelve el turno en curso (con
 * margen previo), si no el siguiente del día, si no el último que cerró.
 * Soporta turnos que cruzan medianoche.
 */
export function pickServiceForInstant<S extends ServiceWindowInput>(
  services: S[],
  dayOfWeek: number,
  localMinutes: number,
): S | null {
  type Window = { service: S; open: number; close: number };
  const windows: Window[] = [];
  const yesterday = (dayOfWeek + 6) % 7;
  for (const service of services) {
    for (const s of service.schedules) {
      if (!s.isActive) continue;
      const open = minutesOf(s.openTime);
      let close = minutesOf(s.closeTime);
      if (close <= open) close += 24 * 60;
      if (s.dayOfWeek === dayOfWeek) windows.push({ service, open, close });
      // Turno de ayer que sigue abierto pasada la medianoche.
      if (s.dayOfWeek === yesterday && close > 24 * 60) {
        windows.push({ service, open: open - 24 * 60, close: close - 24 * 60 });
      }
    }
  }
  if (windows.length === 0) return null;
  const current = windows
    .filter((w) => localMinutes >= w.open - SERVICE_LEAD_MINUTES && localMinutes < w.close)
    .sort((a, b) => a.open - b.open)[0];
  if (current) return current.service;
  const upcoming = windows
    .filter((w) => w.open > localMinutes)
    .sort((a, b) => a.open - b.open)[0];
  if (upcoming) return upcoming.service;
  return windows.sort((a, b) => b.close - a.close)[0].service;
}

export type FloorStats = {
  tables: number;
  free: number;
  reserved: number;
  occupied: number;
  blocked: number;
  seatedCovers: number;
  totalSeats: number;
};

export function summarizeFloor(
  tables: Array<{
    maxCapacity: number;
    live: { state: LiveTableState; current?: { id: string; partySize: number; status: string } };
  }>,
): FloorStats {
  const stats: FloorStats = {
    tables: tables.length,
    free: 0,
    reserved: 0,
    occupied: 0,
    blocked: 0,
    seatedCovers: 0,
    totalSeats: 0,
  };
  const counted = new Set<string>();
  for (const t of tables) {
    stats.totalSeats += t.maxCapacity;
    if (t.live.state === "FREE") stats.free += 1;
    else if (t.live.state === "RESERVED") stats.reserved += 1;
    else if (t.live.state === "OCCUPIED") stats.occupied += 1;
    else stats.blocked += 1;
    // Una reserva en varias mesas (combinación) cuenta sus cubiertos una vez.
    const current = t.live.current;
    if (current && current.status === "SEATED" && !counted.has(current.id)) {
      counted.add(current.id);
      stats.seatedCovers += current.partySize;
    }
  }
  return stats;
}
