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
