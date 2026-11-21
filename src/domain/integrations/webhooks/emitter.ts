import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  guestInclude,
  reservationInclude,
  serializeGuest,
  serializeReservation,
} from "@/domain/integrations/api/serializers";
import {
  endpointWantsEvent,
  WEBHOOK_API_VERSION,
  type WebhookEnvelope,
  type WebhookEventType,
} from "./events";

/**
 * Emisión de eventos hacia los webhooks del local (patrón outbox).
 *
 * Solo escribe en BD (evento + una entrega PENDING por endpoint suscrito); el
 * envío HTTP lo hace el cron `/api/cron/webhooks`. Nunca lanza: un fallo aquí
 * no puede romper una reserva.
 */
export async function enqueueWebhookEvent(params: {
  venue: { id: string; slug: string };
  type: string;
  object: unknown;
  previous?: Record<string, unknown>;
  /** Solo para el evento de prueba: limita a un endpoint concreto. */
  endpointIds?: string[];
}): Promise<{ eventId: string; deliveryIds: string[] } | null> {
  const endpoints = await prisma.webhookEndpoint.findMany({
    where: {
      venueId: params.venue.id,
      isActive: true,
      ...(params.endpointIds ? { id: { in: params.endpointIds } } : {}),
    },
    select: { id: true, events: true },
  });
  const targets = params.endpointIds
    ? endpoints
    : endpoints.filter((e) => endpointWantsEvent(e.events, params.type));
  if (!targets.length) return null;

  const event = await prisma.webhookEvent.create({
    data: { venueId: params.venue.id, type: params.type, payload: {} },
  });
  const envelope: WebhookEnvelope = {
    id: event.id,
    type: params.type,
    createdAt: event.createdAt.toISOString(),
    apiVersion: WEBHOOK_API_VERSION,
    venue: { id: params.venue.id, slug: params.venue.slug },
    data: params.previous
      ? { object: params.object, previous: params.previous }
      : { object: params.object },
  };
  await prisma.webhookEvent.update({
    where: { id: event.id },
    data: { payload: envelope as unknown as Prisma.InputJsonValue },
  });
  const deliveryIds: string[] = [];
  for (const target of targets) {
    const d = await prisma.webhookDelivery.create({
      data: { endpointId: target.id, eventId: event.id, eventType: params.type },
      select: { id: true },
    });
    deliveryIds.push(d.id);
  }
  return { eventId: event.id, deliveryIds };
}

function logEmitError(type: string, e: unknown) {
  // Sin datos personales: solo el tipo de evento y el mensaje técnico.
  console.error(`[webhooks] no se pudo encolar ${type}:`, e instanceof Error ? e.message : e);
}

export async function emitReservationEvent(
  type: WebhookEventType,
  reservationId: string,
  previous?: Record<string, unknown>,
): Promise<void> {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: { ...reservationInclude, venue: { select: { id: true, slug: true, timezone: true } } },
    });
    if (!reservation) return;
    await enqueueWebhookEvent({
      venue: reservation.venue,
      type,
      object: serializeReservation(reservation, reservation.venue.timezone),
      previous,
    });
  } catch (e) {
    logEmitError(type, e);
  }
}

export async function emitGuestEvent(
  type: "guest.created" | "guest.updated",
  guestId: string,
): Promise<void> {
  try {
    const guest = await prisma.guest.findUnique({
      where: { id: guestId },
      include: { ...guestInclude, venue: { select: { id: true, slug: true, timezone: true } } },
    });
    if (!guest) return;
    await enqueueWebhookEvent({
      venue: guest.venue,
      type,
      object: serializeGuest(guest, guest.venue.timezone),
    });
  } catch (e) {
    logEmitError(type, e);
  }
}

export async function emitReviewEvent(reviewId: string): Promise<void> {
  try {
    const review = await prisma.review.findUnique({
      where: { id: reviewId },
      include: { venue: { select: { id: true, slug: true, timezone: true } } },
    });
    if (!review) return;
    await enqueueWebhookEvent({
      venue: review.venue,
      type: "review.created",
      object: {
        object: "review",
        id: review.id,
        reservationId: review.reservationId,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt.toISOString(),
      },
    });
  } catch (e) {
    logEmitError("review.created", e);
  }
}

type ReservationSnapshot = {
  status: string;
  dateTime: Date;
  partySize: number;
  notes: string | null;
};

/**
 * Qué eventos genera un cambio de reserva:
 * - cambio de estado → `reservation.status_changed` (+ `reservation.cancelled`
 *   si pasa a CANCELLED);
 * - cambio de fecha, personas o notas → `reservation.updated`.
 */
export function reservationEventsForChange(
  prev: ReservationSnapshot,
  next: ReservationSnapshot,
): { types: WebhookEventType[]; previous: Record<string, unknown> } {
  const types: WebhookEventType[] = [];
  const previous: Record<string, unknown> = {};
  if (prev.status !== next.status) {
    previous.status = prev.status;
    types.push("reservation.status_changed");
    if (next.status === "CANCELLED") types.push("reservation.cancelled");
  }
  const dataChanged =
    prev.dateTime.getTime() !== next.dateTime.getTime() ||
    prev.partySize !== next.partySize ||
    (prev.notes ?? null) !== (next.notes ?? null);
  if (dataChanged) {
    if (prev.dateTime.getTime() !== next.dateTime.getTime()) previous.start = prev.dateTime.toISOString();
    if (prev.partySize !== next.partySize) previous.partySize = prev.partySize;
    if ((prev.notes ?? null) !== (next.notes ?? null)) previous.notes = prev.notes;
    types.push("reservation.updated");
  }
  return { types, previous };
}

export async function emitReservationChange(
  reservationId: string,
  prev: ReservationSnapshot,
  next: ReservationSnapshot,
): Promise<void> {
  const { types, previous } = reservationEventsForChange(prev, next);
  for (const type of types) await emitReservationEvent(type, reservationId, previous);
}
