import webpush from "web-push";
import { prisma } from "@/lib/prisma";
import { getVapidConfig, type VapidConfig } from "./config";
import {
  buildReservationPayload,
  wantsEvent,
  type PushEventType,
  type PushPayload,
  type PushPreferenceFlags,
  type ReservationForPush,
} from "./events";

/** Tras este número de fallos seguidos (no 404/410) se descarta la suscripción. */
export const MAX_CONSECUTIVE_FAILURES = 10;

export type StoredSubscription = {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  failureCount: number;
};

export type RecipientCandidate = StoredSubscription & {
  user: {
    id: string;
    email: string;
    isSuperAdmin: boolean;
    /** Membresías del usuario en el local (filtradas por venueId). */
    memberships: { id: string }[];
  };
};

export type SendPushParams = {
  venueId: string;
  event: PushEventType;
  payload: PushPayload;
  /** Usuario que provocó el evento: no se le notifica a sí mismo. */
  excludeUserId?: string;
  excludeEmail?: string;
  /** Limita el envío a un usuario concreto (p.ej. notificación de prueba). */
  onlyUserId?: string;
};

export type SendResult = {
  sent: number;
  removed: number;
  failed: number;
  skipped: boolean;
};

type Sender = (
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: string,
  vapid: VapidConfig,
) => Promise<unknown>;

const defaultSender: Sender = (subscription, payload, vapid) =>
  webpush.sendNotification(subscription, payload, {
    TTL: 60 * 60,
    urgency: "high",
    vapidDetails: {
      subject: vapid.subject,
      publicKey: vapid.publicKey,
      privateKey: vapid.privateKey,
    },
  });

/**
 * Selecciona las suscripciones que deben recibir el evento:
 * - el usuario sigue teniendo acceso al local (membresía o superadmin),
 * - sus preferencias permiten el tipo de evento (sin fila = todo activado),
 * - no es quien provocó el evento.
 */
export function selectRecipients(
  candidates: RecipientCandidate[],
  preferences: Map<string, PushPreferenceFlags>,
  params: Pick<
    SendPushParams,
    "event" | "excludeUserId" | "excludeEmail" | "onlyUserId"
  >,
): RecipientCandidate[] {
  const excludedEmail = params.excludeEmail?.toLowerCase();
  return candidates.filter((c) => {
    if (params.onlyUserId && c.userId !== params.onlyUserId) return false;
    if (params.excludeUserId && c.userId === params.excludeUserId) return false;
    if (excludedEmail && c.user.email.toLowerCase() === excludedEmail) {
      return false;
    }
    if (!c.user.isSuperAdmin && c.user.memberships.length === 0) return false;
    return wantsEvent(preferences.get(c.userId), params.event);
  });
}

function getStatusCode(error: unknown): number | undefined {
  if (error && typeof error === "object" && "statusCode" in error) {
    const code = (error as { statusCode: unknown }).statusCode;
    return typeof code === "number" ? code : undefined;
  }
  return undefined;
}

/** 404/410: el servicio push indica que la suscripción ya no existe. */
export function isGoneError(error: unknown): boolean {
  const code = getStatusCode(error);
  return code === 404 || code === 410;
}

export async function sendPushToVenue(
  params: SendPushParams,
  sender: Sender = defaultSender,
): Promise<SendResult> {
  const vapid = getVapidConfig();
  if (!vapid) return { sent: 0, removed: 0, failed: 0, skipped: true };

  const candidates = (await prisma.pushSubscription.findMany({
    where: { venueId: params.venueId },
    select: {
      id: true,
      userId: true,
      endpoint: true,
      p256dh: true,
      auth: true,
      failureCount: true,
      user: {
        select: {
          id: true,
          email: true,
          isSuperAdmin: true,
          memberships: {
            where: { venueId: params.venueId },
            select: { id: true },
          },
        },
      },
    },
  })) as RecipientCandidate[];

  if (candidates.length === 0) {
    return { sent: 0, removed: 0, failed: 0, skipped: false };
  }

  const userIds = [...new Set(candidates.map((c) => c.userId))];
  const prefRows = await prisma.pushPreference.findMany({
    where: { venueId: params.venueId, userId: { in: userIds } },
  });
  const preferences = new Map<string, PushPreferenceFlags>(
    prefRows.map((p) => [p.userId, p]),
  );

  const recipients = selectRecipients(candidates, preferences, params);
  const body = JSON.stringify(params.payload);

  const results = await Promise.allSettled(
    recipients.map((sub) =>
      sender(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        body,
        vapid,
      ),
    ),
  );

  const result: SendResult = { sent: 0, removed: 0, failed: 0, skipped: false };
  const goneEndpoints: string[] = [];
  const toDelete: string[] = [];
  const succeeded: string[] = [];
  const failedSubs: StoredSubscription[] = [];

  results.forEach((r, i) => {
    const sub = recipients[i];
    if (r.status === "fulfilled") {
      succeeded.push(sub.id);
      result.sent++;
    } else if (isGoneError(r.reason)) {
      goneEndpoints.push(sub.endpoint);
      result.removed++;
    } else {
      result.failed++;
      if (sub.failureCount + 1 >= MAX_CONSECUTIVE_FAILURES) {
        toDelete.push(sub.id);
      } else {
        failedSubs.push(sub);
      }
      console.warn(
        `[push] fallo enviando a suscripción ${sub.id}:`,
        r.reason instanceof Error ? r.reason.message : r.reason,
      );
    }
  });

  const writes: Promise<unknown>[] = [];
  if (goneEndpoints.length > 0) {
    // El endpoint caducado no sirve para ningún local: se borra entero.
    writes.push(
      prisma.pushSubscription.deleteMany({
        where: { endpoint: { in: goneEndpoints } },
      }),
    );
  }
  if (toDelete.length > 0) {
    writes.push(
      prisma.pushSubscription.deleteMany({ where: { id: { in: toDelete } } }),
    );
  }
  if (succeeded.length > 0) {
    writes.push(
      prisma.pushSubscription.updateMany({
        where: { id: { in: succeeded } },
        data: { failureCount: 0, lastSuccessAt: new Date() },
      }),
    );
  }
  if (failedSubs.length > 0) {
    writes.push(
      prisma.pushSubscription.updateMany({
        where: { id: { in: failedSubs.map((s) => s.id) } },
        data: { failureCount: { increment: 1 } },
      }),
    );
  }
  await Promise.allSettled(writes);

  return result;
}

export type ReservationPushOptions = {
  excludeUserId?: string;
  excludeEmail?: string;
};

/**
 * Notifica un evento de reserva al equipo. Nunca lanza: un fallo de push
 * no debe afectar a la reserva.
 */
export async function notifyReservationEvent(
  event: Exclude<PushEventType, "TEST">,
  reservation: ReservationForPush & { venueId: string },
  options: ReservationPushOptions = {},
): Promise<SendResult | null> {
  try {
    if (!getVapidConfig()) return null;
    return await sendPushToVenue({
      venueId: reservation.venueId,
      event,
      payload: buildReservationPayload(event, reservation),
      ...options,
    });
  } catch (error) {
    console.error("[push] error notificando evento de reserva", error);
    return null;
  }
}

/**
 * Versión "dispara y olvida" para usar en el flujo de reservas: no añade
 * latencia a la respuesta y nunca propaga errores.
 */
export function queueReservationPush(
  event: Exclude<PushEventType, "TEST">,
  reservation: ReservationForPush & { venueId: string },
  options: ReservationPushOptions = {},
): void {
  if (!getVapidConfig()) return;
  void notifyReservationEvent(event, reservation, options).catch(() => {});
}
