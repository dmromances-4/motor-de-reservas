import type {
  NotificationType,
  ReservationSource,
  ReservationStatus,
} from "@/generated/prisma/client";

/** Reglas puras de comunicaciones (testeables sin BD). */

export type CommunicationSettingsLike = {
  requiresManualValidation: boolean;
  groupRequestMinPartySize: number | null;
  reconfirmationEnabled: boolean;
  reconfirmationDaysBefore: number;
};

export const DEFAULT_COMMUNICATION_SETTINGS: CommunicationSettingsLike = {
  requiresManualValidation: false,
  groupRequestMinPartySize: null,
  reconfirmationEnabled: false,
  reconfirmationDaysBefore: 2,
};

/** Orígenes en los que el cliente reserva por sí mismo (aplican validación manual / grupos). */
const SELF_SERVICE_SOURCES: readonly ReservationSource[] = [
  "WIDGET",
  "MARKETPLACE",
  "INSTAGRAM",
];

export function resolveInitialStatus(params: {
  source: ReservationSource;
  partySize: number;
  settings: CommunicationSettingsLike | null;
}): {
  status: ReservationStatus;
  notification: Extract<NotificationType, "CONFIRMATION" | "RECEIVED" | "GROUP_REQUEST">;
} {
  const s = params.settings ?? DEFAULT_COMMUNICATION_SETTINGS;
  if (!SELF_SERVICE_SOURCES.includes(params.source)) {
    return { status: "CONFIRMED", notification: "CONFIRMATION" };
  }
  if (
    s.groupRequestMinPartySize != null &&
    s.groupRequestMinPartySize > 0 &&
    params.partySize >= s.groupRequestMinPartySize
  ) {
    return { status: "GROUP_REQUESTED", notification: "GROUP_REQUEST" };
  }
  if (s.requiresManualValidation) {
    return { status: "PENDING", notification: "RECEIVED" };
  }
  return { status: "CONFIRMED", notification: "CONFIRMATION" };
}

/** Qué emails provoca un cambio de reserva hecho por el local o el cliente. */
export function notificationsForUpdate(params: {
  previous: { status: ReservationStatus; dateTime: Date; partySize: number };
  next: { status: ReservationStatus; dateTime: Date; partySize: number };
}): NotificationType[] {
  const { previous, next } = params;
  const out: NotificationType[] = [];
  if (previous.status !== next.status) {
    if (next.status === "CANCELLED") out.push("CANCELLATION");
    if (next.status === "NO_SHOW") out.push("NO_SHOW");
    if (
      (previous.status === "PENDING" || previous.status === "GROUP_REQUESTED") &&
      next.status === "CONFIRMED"
    ) {
      out.push("VALIDATED");
    }
  }
  const moved =
    previous.dateTime.getTime() !== next.dateTime.getTime() ||
    previous.partySize !== next.partySize;
  if (moved && ["GROUP_REQUESTED", "PENDING", "CONFIRMED"].includes(next.status)) {
    out.push("MODIFIED");
  }
  return out;
}

export type ReconfirmationCandidate = {
  id: string;
  venueId: string;
  status: ReservationStatus;
  dateTime: Date;
  reconfirmedAt: Date | null;
  guestEmail: string | null;
  alreadyRequested: boolean;
};

/** No se pide reconfirmar si faltan menos de estas horas (ya no tiene sentido). */
export const RECONFIRMATION_MIN_LEAD_HOURS = 3;

/**
 * Selecciona las reservas a las que el cron debe enviar el recordatorio de
 * reconfirmación: confirmadas, sin reconfirmar, con email, sin envío previo y
 * dentro de la ventana [ahora + margen, ahora + N días] del local.
 */
export function selectReconfirmationCandidates<T extends ReconfirmationCandidate>(
  reservations: T[],
  settingsByVenue: Map<string, CommunicationSettingsLike>,
  now: Date,
): T[] {
  return reservations.filter((r) => {
    const settings = settingsByVenue.get(r.venueId);
    if (!settings?.reconfirmationEnabled) return false;
    if (r.status !== "CONFIRMED") return false;
    if (r.reconfirmedAt) return false;
    if (r.alreadyRequested) return false;
    if (!r.guestEmail || isPlaceholderEmail(r.guestEmail)) return false;

    const msUntil = r.dateTime.getTime() - now.getTime();
    const minMs = RECONFIRMATION_MIN_LEAD_HOURS * 60 * 60 * 1000;
    const maxMs = Math.max(1, settings.reconfirmationDaysBefore) * 24 * 60 * 60 * 1000;
    return msUntil >= minMs && msUntil <= maxMs;
  });
}

/**
 * Emails ficticios a los que nunca se envía nada: los generados para reservas
 * manuales o importadas (`*@*.local`) y los dominios reservados (RFC 2606) que
 * usan los datos de ejemplo del onboarding (`@demo.invalid`, `.test`, `.example`).
 */
export function isPlaceholderEmail(email: string): boolean {
  return /\.(local|invalid|test|example)$/i.test(email.trim());
}

/** El cliente puede reconfirmar si la reserva está confirmada y aún no ha pasado. */
export function canReconfirm(
  r: { status: ReservationStatus; dateTime: Date; reconfirmedAt: Date | null },
  now: Date,
): boolean {
  return r.status === "CONFIRMED" && !r.reconfirmedAt && r.dateTime > now;
}

/** El cliente puede cancelar desde su enlace respetando la antelación del local. */
export function canGuestCancel(
  r: { status: ReservationStatus; dateTime: Date },
  cancellationHours: number,
  now: Date,
): boolean {
  if (!["PENDING", "CONFIRMED"].includes(r.status)) return false;
  const limit = r.dateTime.getTime() - Math.max(0, cancellationHours) * 3600 * 1000;
  return now.getTime() <= limit;
}
