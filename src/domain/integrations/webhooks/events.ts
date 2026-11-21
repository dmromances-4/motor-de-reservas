/** Eventos que se pueden suscribir en un endpoint de webhooks. */
export const WEBHOOK_EVENTS = [
  "reservation.created",
  "reservation.updated",
  "reservation.cancelled",
  "reservation.status_changed",
  "guest.created",
  "guest.updated",
  "review.created",
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENTS)[number];

export const WEBHOOK_EVENT_LABELS: Record<WebhookEventType, string> = {
  "reservation.created": "Reserva creada",
  "reservation.updated": "Reserva modificada (fecha, personas, notas)",
  "reservation.cancelled": "Reserva cancelada",
  "reservation.status_changed": "Cambio de estado (llegada, sentados, no-show…)",
  "guest.created": "Cliente creado",
  "guest.updated": "Cliente actualizado",
  "review.created": "Reseña recibida",
};

/** Evento sintético que solo envía el botón "Probar endpoint". */
export const TEST_EVENT_TYPE = "webhook.test";

export function isWebhookEventType(value: string): value is WebhookEventType {
  return (WEBHOOK_EVENTS as readonly string[]).includes(value);
}

/** Un endpoint suscrito a "*" recibe todos los eventos. */
export function endpointWantsEvent(events: readonly string[], type: string): boolean {
  return events.includes("*") || events.includes(type);
}

export type WebhookEnvelope = {
  id: string;
  type: string;
  createdAt: string;
  apiVersion: string;
  venue: { id: string; slug: string };
  data: { object: unknown; previous?: Record<string, unknown> };
};

export const WEBHOOK_API_VERSION = "2026-11-21";
