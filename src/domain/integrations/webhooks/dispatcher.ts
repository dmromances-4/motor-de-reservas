import { prisma } from "@/lib/prisma";
import { classifyResponse, DISABLE_AFTER_CONSECUTIVE_FAILURES, MAX_ATTEMPTS, nextAttemptAt } from "./retry";
import { signPayload, SIGNATURE_HEADER } from "./signing";
import { checkWebhookUrl } from "./url-safety";

/**
 * Envío de las entregas pendientes. Lo llama el cron `/api/cron/webhooks`
 * (cada minuto) y, para reenvíos/pruebas manuales, el panel.
 */
const REQUEST_TIMEOUT_MS = 10_000;
const LOCK_MS = 2 * 60_000;
const MAX_STORED_BODY = 1_000;
const CONCURRENCY = 5;

export type DeliveryOutcome = {
  deliveryId: string;
  status: "SUCCEEDED" | "PENDING" | "FAILED";
  responseStatus: number | null;
  error: string | null;
  durationMs: number;
};

type HttpResult = { status: number | null; body: string | null; error: string | null; durationMs: number };

export type HttpPoster = (
  url: string,
  init: { body: string; headers: Record<string, string> },
) => Promise<HttpResult>;

export const defaultPoster: HttpPoster = async (url, init) => {
  const started = Date.now();
  const check = await checkWebhookUrl(url);
  if (!check.ok) return { status: null, body: null, error: check.reason, durationMs: 0 };
  try {
    const res = await fetch(check.url, {
      method: "POST",
      headers: init.headers,
      body: init.body,
      redirect: "manual",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
    const text = await res.text().catch(() => "");
    return {
      status: res.status,
      body: text.slice(0, MAX_STORED_BODY),
      error: res.status >= 300 && res.status < 400 ? "Redirección no seguida" : null,
      durationMs: Date.now() - started,
    };
  } catch (e) {
    const message =
      e instanceof Error && e.name === "TimeoutError"
        ? `Sin respuesta en ${REQUEST_TIMEOUT_MS / 1000} s`
        : e instanceof Error
          ? e.message
          : "Error de red";
    return { status: null, body: null, error: message.slice(0, 300), durationMs: Date.now() - started };
  }
};

export function buildDeliveryHeaders(params: {
  secret: string;
  body: string;
  eventId: string;
  eventType: string;
  deliveryId: string;
  attempt: number;
  now?: number;
}): Record<string, string> {
  const { header, timestamp } = signPayload(params.secret, params.body, params.now);
  return {
    "Content-Type": "application/json",
    "User-Agent": "MotorReservas-Webhooks/1.0",
    [SIGNATURE_HEADER]: header,
    "X-Webhook-Id": params.eventId,
    "X-Webhook-Event": params.eventType,
    "X-Webhook-Timestamp": String(timestamp),
    "X-Webhook-Delivery": params.deliveryId,
    "X-Webhook-Attempt": String(params.attempt),
  };
}

/** Ejecuta un intento de entrega y actualiza la BD. */
export async function attemptDelivery(
  deliveryId: string,
  poster: HttpPoster = defaultPoster,
): Promise<DeliveryOutcome | null> {
  const delivery = await prisma.webhookDelivery.findUnique({
    where: { id: deliveryId },
    include: { endpoint: true, event: true },
  });
  if (!delivery) return null;

  const attempt = delivery.attempts + 1;
  const body = JSON.stringify(delivery.event.payload);
  const headers = buildDeliveryHeaders({
    secret: delivery.endpoint.secret,
    body,
    eventId: delivery.eventId,
    eventType: delivery.eventType,
    deliveryId: delivery.id,
    attempt,
  });
  const result = await poster(delivery.endpoint.url, { body, headers });
  const kind = classifyResponse(result.status);
  const now = new Date();

  let status: DeliveryOutcome["status"];
  let next: Date | null = null;
  if (kind === "success") status = "SUCCEEDED";
  else if (kind === "gone") status = "FAILED";
  else {
    next = nextAttemptAt(attempt, now);
    status = next ? "PENDING" : "FAILED";
  }

  await prisma.webhookDelivery.update({
    where: { id: delivery.id },
    data: {
      status,
      attempts: attempt,
      lastAttemptAt: now,
      nextAttemptAt: next ?? now,
      lockedUntil: null,
      responseStatus: result.status,
      responseBody: result.body,
      error: result.error ?? (kind === "success" ? null : `HTTP ${result.status ?? "—"}`),
      durationMs: result.durationMs,
    },
  });

  if (kind === "success") {
    await prisma.webhookEndpoint.update({
      where: { id: delivery.endpointId },
      data: { consecutiveFailures: 0, lastDeliveryAt: now, lastSuccessAt: now },
    });
  } else {
    const failures = delivery.endpoint.consecutiveFailures + 1;
    const disable = kind === "gone" || failures >= DISABLE_AFTER_CONSECUTIVE_FAILURES;
    await prisma.webhookEndpoint.update({
      where: { id: delivery.endpointId },
      data: {
        consecutiveFailures: failures,
        lastDeliveryAt: now,
        ...(disable ? { isActive: false, disabledAt: now } : {}),
      },
    });
  }

  return {
    deliveryId: delivery.id,
    status,
    responseStatus: result.status,
    error: result.error,
    durationMs: result.durationMs,
  };
}

/** Procesa un lote de entregas vencidas. */
export async function processDueWebhookDeliveries(
  opts: { limit?: number; now?: Date; poster?: HttpPoster } = {},
) {
  const now = opts.now ?? new Date();
  const due = await prisma.webhookDelivery.findMany({
    where: {
      status: "PENDING",
      nextAttemptAt: { lte: now },
      OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
      endpoint: { isActive: true },
    },
    orderBy: { nextAttemptAt: "asc" },
    take: opts.limit ?? 100,
    select: { id: true },
  });

  const claimed: string[] = [];
  for (const d of due) {
    const res = await prisma.webhookDelivery.updateMany({
      where: {
        id: d.id,
        status: "PENDING",
        OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
      },
      data: { lockedUntil: new Date(now.getTime() + LOCK_MS) },
    });
    if (res.count === 1) claimed.push(d.id);
  }

  const outcomes: DeliveryOutcome[] = [];
  for (let i = 0; i < claimed.length; i += CONCURRENCY) {
    const batch = claimed.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map((id) => attemptDelivery(id, opts.poster).catch(() => null)),
    );
    for (const r of results) if (r) outcomes.push(r);
  }

  return {
    processed: outcomes.length,
    succeeded: outcomes.filter((o) => o.status === "SUCCEEDED").length,
    retrying: outcomes.filter((o) => o.status === "PENDING").length,
    failed: outcomes.filter((o) => o.status === "FAILED").length,
    maxAttempts: MAX_ATTEMPTS,
  };
}

/** Las entregas y eventos antiguos se purgan a los 30 días. */
export async function purgeOldWebhookData(now: Date = new Date()) {
  const cutoff = new Date(now.getTime() - 30 * 24 * 3_600_000);
  const events = await prisma.webhookEvent.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return { events: events.count };
}
