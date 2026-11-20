import { formatTime } from "@/lib/utils";

/** Eventos que pueden generar una notificación push al equipo. */
export type PushEventType =
  | "NEW_RESERVATION"
  | "CANCELLATION"
  | "PENDING_REQUEST"
  | "MODIFICATION"
  | "TEST";

/** Preferencias por usuario+local (columna en PushPreference). */
export type PushPreferenceFlags = {
  newReservation: boolean;
  cancellation: boolean;
  pendingRequest: boolean;
  modification: boolean;
};

export const DEFAULT_PUSH_PREFERENCES: PushPreferenceFlags = {
  newReservation: true,
  cancellation: true,
  pendingRequest: true,
  modification: true,
};

export const PUSH_PREFERENCE_LABELS: Record<keyof PushPreferenceFlags, string> =
  {
    newReservation: "Nuevas reservas",
    cancellation: "Cancelaciones del cliente",
    pendingRequest: "Solicitudes pendientes de validar",
    modification: "Modificaciones",
  };

const EVENT_TO_PREFERENCE: Record<
  Exclude<PushEventType, "TEST">,
  keyof PushPreferenceFlags
> = {
  NEW_RESERVATION: "newReservation",
  CANCELLATION: "cancellation",
  PENDING_REQUEST: "pendingRequest",
  MODIFICATION: "modification",
};

export function wantsEvent(
  prefs: PushPreferenceFlags | null | undefined,
  event: PushEventType,
): boolean {
  if (event === "TEST") return true;
  const flags = prefs ?? DEFAULT_PUSH_PREFERENCES;
  return flags[EVENT_TO_PREFERENCE[event]];
}

/** Payload que recibe el service worker (`public/sw.js`). */
export type PushPayload = {
  title: string;
  body: string;
  /** Ruta relativa que se abre al pulsar la notificación. */
  url: string;
  /** Agrupa/reemplaza notificaciones de la misma reserva. */
  tag?: string;
  event: PushEventType;
  reservationId?: string;
};

export type ReservationForPush = {
  id: string;
  dateTime: Date;
  partySize: number;
  source: string;
  guest: { firstName: string; lastName?: string | null };
  venue: { name: string; timezone: string };
};

const SOURCE_LABELS: Record<string, string> = {
  WIDGET: "web",
  PHONE: "teléfono",
  WALK_IN: "walk-in",
  MARKETPLACE: "marketplace",
  GOOGLE: "Google",
  OPENTABLE: "OpenTable",
  THEFORK: "TheFork",
  INSTAGRAM: "Instagram",
};

function formatShortDate(date: Date, timezone: string) {
  return date.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: timezone,
  });
}

export function buildReservationPayload(
  event: Exclude<PushEventType, "TEST">,
  reservation: ReservationForPush,
): PushPayload {
  const guestName = [reservation.guest.firstName, reservation.guest.lastName]
    .filter(Boolean)
    .join(" ");
  const tz = reservation.venue.timezone;
  const when = `${formatShortDate(reservation.dateTime, tz)}, ${formatTime(reservation.dateTime, tz)}`;
  const pax = `${reservation.partySize} ${reservation.partySize === 1 ? "persona" : "personas"}`;
  const source = SOURCE_LABELS[reservation.source] ?? reservation.source;

  const titles: Record<typeof event, string> = {
    NEW_RESERVATION: `Nueva reserva (${source})`,
    CANCELLATION: "Reserva cancelada por el cliente",
    PENDING_REQUEST: "Solicitud pendiente de validar",
    MODIFICATION: "Reserva modificada",
  };

  return {
    title: `${titles[event]} · ${reservation.venue.name}`,
    body: `${guestName} · ${pax} · ${when}`,
    url: `/dashboard/reservations/${reservation.id}`,
    tag: `reservation-${reservation.id}`,
    event,
    reservationId: reservation.id,
  };
}
