/**
 * Ciclo de vida de una reserva en sala.
 *
 * Estados (enum Prisma `ReservationStatus`):
 * - GROUP_REQUESTED: grupo solicitado, pendiente de que el local lo apruebe.
 * - PENDING: pendiente de confirmar.
 * - CONFIRMED: confirmada.
 * - LATE: llegada tarde (marcada a mano). Además existe un "tarde calculado":
 *   ver `effectiveStatus`, que no persiste nada.
 * - ARRIVED: el cliente ha llegado (esperando mesa / en barra).
 * - SEATED: sentados en la mesa.
 * - RELEASED: mesa liberada (clientes se han ido y la mesa queda limpia y
 *   disponible). Cuenta como visita finalizada.
 * - COMPLETED: completada (cierre administrativo; se mantiene por compatibilidad).
 * - CANCELLED / NO_SHOW: terminales sin visita.
 *
 * Esta es la única fuente de verdad sobre qué estados ocupan capacidad;
 * `availability/engine.ts` y `reservations/service.ts` la consumen.
 */

export const RESERVATION_STATUSES = [
  "GROUP_REQUESTED",
  "PENDING",
  "CONFIRMED",
  "LATE",
  "ARRIVED",
  "SEATED",
  "RELEASED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;

export type ReservationStatusValue = (typeof RESERVATION_STATUSES)[number];

/** Estados que ocupan capacidad / mesa (anti-overbooking). */
export const ACTIVE_RESERVATION_STATUSES = [
  "GROUP_REQUESTED",
  "PENDING",
  "CONFIRMED",
  "LATE",
  "ARRIVED",
  "SEATED",
] as const satisfies readonly ReservationStatusValue[];

/** Estados con el cliente físicamente en el local. */
export const IN_HOUSE_STATUSES = [
  "ARRIVED",
  "SEATED",
] as const satisfies readonly ReservationStatusValue[];

/** Estados que significan visita realizada (fidelización, POS, reseñas). */
export const VISIT_FINISHED_STATUSES = [
  "RELEASED",
  "COMPLETED",
] as const satisfies readonly ReservationStatusValue[];

/** Estados que no cuentan como pax reservados (no vienen). */
export const NOT_COMING_STATUSES = [
  "CANCELLED",
  "NO_SHOW",
] as const satisfies readonly ReservationStatusValue[];

const TRANSITIONS: Record<ReservationStatusValue, readonly ReservationStatusValue[]> = {
  GROUP_REQUESTED: ["PENDING", "CONFIRMED", "CANCELLED"],
  PENDING: ["CONFIRMED", "LATE", "ARRIVED", "SEATED", "CANCELLED", "NO_SHOW"],
  CONFIRMED: ["LATE", "ARRIVED", "SEATED", "CANCELLED", "NO_SHOW"],
  LATE: ["ARRIVED", "SEATED", "CANCELLED", "NO_SHOW"],
  ARRIVED: ["SEATED", "CANCELLED"],
  SEATED: ["RELEASED", "COMPLETED"],
  RELEASED: [],
  COMPLETED: [],
  CANCELLED: [],
  // Corrección: el cliente aparece después de marcarlo como no-show.
  NO_SHOW: ["ARRIVED", "SEATED"],
};

export function isReservationStatus(value: string): value is ReservationStatusValue {
  return (RESERVATION_STATUSES as readonly string[]).includes(value);
}

export function allowedTransitions(from: string): readonly ReservationStatusValue[] {
  return isReservationStatus(from) ? TRANSITIONS[from] : [];
}

export function canTransition(from: string, to: string): boolean {
  return (allowedTransitions(from) as readonly string[]).includes(to);
}

export function isActiveStatus(status: string): boolean {
  return (ACTIVE_RESERVATION_STATUSES as readonly string[]).includes(status);
}

export function isVisitFinished(status: string): boolean {
  return (VISIT_FINISHED_STATUSES as readonly string[]).includes(status);
}

export function isTerminalStatus(status: string): boolean {
  return allowedTransitions(status).length === 0;
}

/**
 * Estado inicial de una reserva nueva. Si el local fija un umbral de grupo y
 * la reserva lo alcanza, entra como GROUP_REQUESTED (pendiente de aprobar);
 * sigue reteniendo capacidad para no sobrevender mientras se decide.
 */
export function initialReservationStatus(params: {
  partySize: number;
  groupRequestMinPartySize?: number | null;
}): "CONFIRMED" | "GROUP_REQUESTED" {
  const threshold = params.groupRequestMinPartySize;
  if (threshold && threshold > 0 && params.partySize >= threshold) {
    return "GROUP_REQUESTED";
  }
  return "CONFIRMED";
}

/** Minutos de cortesía antes de considerar una reserva "tarde". */
export const DEFAULT_LATE_GRACE_MINUTES = 15;

/**
 * Estado que se muestra en sala. Una reserva PENDING/CONFIRMED cuya hora ya
 * pasó (más la cortesía) se ve como LATE aunque nadie la haya marcado.
 */
export function effectiveStatus(
  reservation: { status: string; dateTime: Date },
  now: Date = new Date(),
  graceMinutes: number = DEFAULT_LATE_GRACE_MINUTES,
): string {
  if (reservation.status !== "PENDING" && reservation.status !== "CONFIRMED") {
    return reservation.status;
  }
  const lateFrom = reservation.dateTime.getTime() + graceMinutes * 60_000;
  return now.getTime() > lateFrom ? "LATE" : reservation.status;
}

export const STATUS_LABELS: Record<ReservationStatusValue, string> = {
  GROUP_REQUESTED: "Grupo solicitado",
  PENDING: "Pendiente",
  CONFIRMED: "Confirmada",
  LATE: "Llega tarde",
  ARRIVED: "Ha llegado",
  SEATED: "Sentados",
  RELEASED: "Mesa liberada",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  NO_SHOW: "No show",
};

/** Verbo para el botón de acción rápida que lleva a cada estado. */
export const STATUS_ACTION_LABELS: Record<ReservationStatusValue, string> = {
  GROUP_REQUESTED: "Marcar grupo",
  PENDING: "Pasar a pendiente",
  CONFIRMED: "Confirmar",
  LATE: "Llega tarde",
  ARRIVED: "Ha llegado",
  SEATED: "Sentar",
  RELEASED: "Liberar mesa",
  COMPLETED: "Completar",
  CANCELLED: "Cancelar",
  NO_SHOW: "No show",
};

/**
 * Colores de la leyenda (clases Tailwind). `dot` para la leyenda/puntos,
 * `card` para el borde/fondo de la fila del timeline y de la mesa en el mapa.
 */
export const STATUS_COLORS: Record<
  ReservationStatusValue,
  { dot: string; card: string; badge: string }
> = {
  GROUP_REQUESTED: {
    dot: "bg-fuchsia-500",
    card: "border-fuchsia-400 bg-fuchsia-50",
    badge: "bg-fuchsia-100 text-fuchsia-800",
  },
  PENDING: {
    dot: "bg-amber-400",
    card: "border-amber-400 bg-amber-50",
    badge: "bg-amber-100 text-amber-800",
  },
  CONFIRMED: {
    dot: "bg-sky-500",
    card: "border-sky-400 bg-sky-50",
    badge: "bg-sky-100 text-sky-800",
  },
  LATE: {
    dot: "bg-orange-500",
    card: "border-orange-500 bg-orange-50",
    badge: "bg-orange-100 text-orange-800",
  },
  ARRIVED: {
    dot: "bg-violet-500",
    card: "border-violet-400 bg-violet-50",
    badge: "bg-violet-100 text-violet-800",
  },
  SEATED: {
    dot: "bg-emerald-600",
    card: "border-emerald-500 bg-emerald-50",
    badge: "bg-emerald-100 text-emerald-800",
  },
  RELEASED: {
    dot: "bg-teal-300",
    card: "border-teal-300 bg-teal-50",
    badge: "bg-teal-100 text-teal-800",
  },
  COMPLETED: {
    dot: "bg-zinc-400",
    card: "border-zinc-300 bg-zinc-50",
    badge: "bg-zinc-100 text-zinc-700",
  },
  CANCELLED: {
    dot: "bg-red-500",
    card: "border-red-300 bg-red-50",
    badge: "bg-red-100 text-red-800",
  },
  NO_SHOW: {
    dot: "bg-rose-800",
    card: "border-rose-700 bg-rose-50",
    badge: "bg-rose-100 text-rose-900",
  },
};

/** Orden de la leyenda en la vista host. */
export const LEGEND_STATUSES: readonly ReservationStatusValue[] = [
  "GROUP_REQUESTED",
  "PENDING",
  "CONFIRMED",
  "LATE",
  "ARRIVED",
  "SEATED",
  "RELEASED",
  "COMPLETED",
  "NO_SHOW",
];
