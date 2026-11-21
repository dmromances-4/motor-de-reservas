import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { attemptDelivery, type DeliveryOutcome } from "./dispatcher";
import { enqueueWebhookEvent } from "./emitter";
import { TEST_EVENT_TYPE, WEBHOOK_EVENTS } from "./events";
import { generateWebhookSecret } from "./signing";
import { checkWebhookUrlSyntax } from "./url-safety";

export class WebhookEndpointError extends Error {}

export const MAX_ENDPOINTS_PER_VENUE = 20;

const eventsSchema = z
  .array(z.enum([...WEBHOOK_EVENTS, "*"]))
  .min(1, "Elige al menos un evento")
  .transform((list) => (list.includes("*") ? ["*"] : [...new Set(list)]));

export const webhookEndpointInputSchema = z.object({
  url: z.string().trim().max(2000),
  description: z.string().trim().max(200).optional().nullable(),
  events: eventsSchema,
  isActive: z.boolean().optional(),
});

function assertUrl(url: string) {
  const check = checkWebhookUrlSyntax(url);
  if (!check.ok) throw new WebhookEndpointError(check.reason);
  return check.url.toString();
}

const publicSelect = {
  id: true,
  url: true,
  description: true,
  events: true,
  isActive: true,
  consecutiveFailures: true,
  disabledAt: true,
  lastDeliveryAt: true,
  lastSuccessAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function listWebhookEndpoints(venueId: string) {
  return prisma.webhookEndpoint.findMany({
    where: { venueId },
    orderBy: { createdAt: "asc" },
    select: publicSelect,
  });
}

export async function getWebhookEndpoint(venueId: string, id: string) {
  return prisma.webhookEndpoint.findFirst({ where: { id, venueId }, select: publicSelect });
}

/** Crea un endpoint; el secreto de firma se devuelve aquí (y se puede revelar en el panel). */
export async function createWebhookEndpoint(
  venueId: string,
  input: z.input<typeof webhookEndpointInputSchema>,
) {
  const data = webhookEndpointInputSchema.parse(input);
  const url = assertUrl(data.url);
  const count = await prisma.webhookEndpoint.count({ where: { venueId } });
  if (count >= MAX_ENDPOINTS_PER_VENUE) {
    throw new WebhookEndpointError(`Máximo ${MAX_ENDPOINTS_PER_VENUE} endpoints por local`);
  }
  const secret = generateWebhookSecret();
  const row = await prisma.webhookEndpoint.create({
    data: {
      venueId,
      url,
      description: data.description ?? null,
      events: data.events,
      secret,
      isActive: data.isActive ?? true,
    },
    select: publicSelect,
  });
  return { ...row, secret };
}

export async function updateWebhookEndpoint(
  venueId: string,
  id: string,
  input: Partial<z.input<typeof webhookEndpointInputSchema>>,
) {
  const data = webhookEndpointInputSchema.partial().parse(input);
  const existing = await prisma.webhookEndpoint.findFirst({ where: { id, venueId } });
  if (!existing) throw new WebhookEndpointError("Endpoint no encontrado");
  return prisma.webhookEndpoint.update({
    where: { id },
    data: {
      ...(data.url !== undefined ? { url: assertUrl(data.url) } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.events !== undefined ? { events: data.events } : {}),
      ...(data.isActive !== undefined
        ? data.isActive
          ? { isActive: true, disabledAt: null, consecutiveFailures: 0 }
          : { isActive: false }
        : {}),
    },
    select: publicSelect,
  });
}

export async function deleteWebhookEndpoint(venueId: string, id: string) {
  const res = await prisma.webhookEndpoint.deleteMany({ where: { id, venueId } });
  if (!res.count) throw new WebhookEndpointError("Endpoint no encontrado");
}

export async function revealWebhookSecret(venueId: string, id: string) {
  const row = await prisma.webhookEndpoint.findFirst({ where: { id, venueId }, select: { secret: true } });
  if (!row) throw new WebhookEndpointError("Endpoint no encontrado");
  return row.secret;
}

export async function rollWebhookSecret(venueId: string, id: string) {
  const existing = await prisma.webhookEndpoint.findFirst({ where: { id, venueId } });
  if (!existing) throw new WebhookEndpointError("Endpoint no encontrado");
  const secret = generateWebhookSecret();
  await prisma.webhookEndpoint.update({ where: { id }, data: { secret } });
  return secret;
}

/** Envía en el acto un evento `webhook.test` al endpoint y devuelve el resultado. */
export async function sendTestWebhook(venueId: string, id: string): Promise<DeliveryOutcome> {
  const endpoint = await prisma.webhookEndpoint.findFirst({
    where: { id, venueId },
    include: { venue: { select: { id: true, slug: true, name: true } } },
  });
  if (!endpoint) throw new WebhookEndpointError("Endpoint no encontrado");
  if (!endpoint.isActive) throw new WebhookEndpointError("Activa el endpoint antes de probarlo");
  const queued = await enqueueWebhookEvent({
    venue: endpoint.venue,
    type: TEST_EVENT_TYPE,
    object: {
      object: "test",
      message: `Prueba de webhook de ${endpoint.venue.name}`,
      sentAt: new Date().toISOString(),
    },
    endpointIds: [endpoint.id],
  });
  if (!queued?.deliveryIds[0]) throw new WebhookEndpointError("No se pudo encolar la prueba");
  const outcome = await attemptDelivery(queued.deliveryIds[0]);
  if (!outcome) throw new WebhookEndpointError("No se pudo enviar la prueba");
  return outcome;
}

/** Reenvío manual: crea una entrega nueva del mismo evento y la envía ya. */
export async function redeliverWebhook(venueId: string, deliveryId: string): Promise<DeliveryOutcome> {
  const original = await prisma.webhookDelivery.findFirst({
    where: { id: deliveryId, endpoint: { venueId } },
    include: { endpoint: { select: { isActive: true } } },
  });
  if (!original) throw new WebhookEndpointError("Entrega no encontrada");
  if (!original.endpoint.isActive) throw new WebhookEndpointError("El endpoint está desactivado");
  const copy = await prisma.webhookDelivery.create({
    data: {
      endpointId: original.endpointId,
      eventId: original.eventId,
      eventType: original.eventType,
    },
  });
  const outcome = await attemptDelivery(copy.id);
  if (!outcome) throw new WebhookEndpointError("No se pudo reenviar");
  return outcome;
}

export async function listRecentDeliveries(venueId: string, opts: { endpointId?: string; take?: number } = {}) {
  return prisma.webhookDelivery.findMany({
    where: { endpoint: { venueId }, ...(opts.endpointId ? { endpointId: opts.endpointId } : {}) },
    orderBy: { createdAt: "desc" },
    take: opts.take ?? 50,
    select: {
      id: true,
      endpointId: true,
      eventId: true,
      eventType: true,
      status: true,
      attempts: true,
      nextAttemptAt: true,
      lastAttemptAt: true,
      responseStatus: true,
      responseBody: true,
      error: true,
      durationMs: true,
      createdAt: true,
      endpoint: { select: { url: true } },
    },
  });
}
