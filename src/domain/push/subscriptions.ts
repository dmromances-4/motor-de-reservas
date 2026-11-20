import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_PUSH_PREFERENCES,
  type PushPreferenceFlags,
} from "./events";

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(512),
  }),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export const pushPreferencesSchema = z.object({
  newReservation: z.boolean(),
  cancellation: z.boolean(),
  pendingRequest: z.boolean(),
  modification: z.boolean(),
});

export async function saveSubscription(params: {
  userId: string;
  venueId: string;
  subscription: PushSubscriptionInput;
  userAgent?: string | null;
}) {
  const { endpoint, keys } = params.subscription;
  return prisma.pushSubscription.upsert({
    where: { endpoint_venueId: { endpoint, venueId: params.venueId } },
    create: {
      userId: params.userId,
      venueId: params.venueId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: params.userAgent?.slice(0, 512) ?? null,
    },
    // Si el dispositivo cambia de usuario, la suscripción pasa al nuevo.
    update: {
      userId: params.userId,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: params.userAgent?.slice(0, 512) ?? null,
      failureCount: 0,
    },
  });
}

export async function removeSubscription(params: {
  userId: string;
  endpoint: string;
  venueId?: string;
}) {
  return prisma.pushSubscription.deleteMany({
    where: {
      userId: params.userId,
      endpoint: params.endpoint,
      ...(params.venueId ? { venueId: params.venueId } : {}),
    },
  });
}

export async function hasSubscription(params: {
  userId: string;
  venueId: string;
  endpoint: string;
}) {
  const count = await prisma.pushSubscription.count({
    where: params,
  });
  return count > 0;
}

export async function getPreferences(
  userId: string,
  venueId: string,
): Promise<PushPreferenceFlags> {
  const row = await prisma.pushPreference.findUnique({
    where: { userId_venueId: { userId, venueId } },
  });
  if (!row) return { ...DEFAULT_PUSH_PREFERENCES };
  return {
    newReservation: row.newReservation,
    cancellation: row.cancellation,
    pendingRequest: row.pendingRequest,
    modification: row.modification,
  };
}

export async function savePreferences(
  userId: string,
  venueId: string,
  prefs: PushPreferenceFlags,
) {
  return prisma.pushPreference.upsert({
    where: { userId_venueId: { userId, venueId } },
    create: { userId, venueId, ...prefs },
    update: prefs,
  });
}
