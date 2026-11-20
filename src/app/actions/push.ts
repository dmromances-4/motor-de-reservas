"use server";

import { headers } from "next/headers";
import { requireAuth, requireVenueAccess } from "@/lib/auth";
import { getActiveVenueId } from "@/lib/venue-context";
import { isPushEnabled } from "@/domain/push/config";
import type { PushPreferenceFlags } from "@/domain/push/events";
import { sendPushToVenue } from "@/domain/push/service";
import {
  getPreferences,
  hasSubscription,
  pushPreferencesSchema,
  pushSubscriptionSchema,
  removeSubscription,
  savePreferences,
  saveSubscription,
  type PushSubscriptionInput,
} from "@/domain/push/subscriptions";

async function requireActiveVenue() {
  const venueId = await getActiveVenueId();
  if (!venueId) throw new Error("NO_VENUE");
  const { session } = await requireVenueAccess(venueId);
  return { venueId, userId: session.user.id };
}

export type PushStatus = {
  enabled: boolean;
  subscribed: boolean;
  preferences: PushPreferenceFlags;
};

/** Estado del push para este dispositivo (endpoint) en el local activo. */
export async function getPushStatus(endpoint?: string | null): Promise<PushStatus> {
  const { venueId, userId } = await requireActiveVenue();
  const [subscribed, preferences] = await Promise.all([
    endpoint
      ? hasSubscription({ userId, venueId, endpoint })
      : Promise.resolve(false),
    getPreferences(userId, venueId),
  ]);
  return { enabled: isPushEnabled(), subscribed, preferences };
}

export async function subscribePush(subscription: PushSubscriptionInput) {
  if (!isPushEnabled()) throw new Error("PUSH_DISABLED");
  const parsed = pushSubscriptionSchema.parse(subscription);
  const { venueId, userId } = await requireActiveVenue();
  const userAgent = (await headers()).get("user-agent");
  await saveSubscription({ userId, venueId, subscription: parsed, userAgent });
  return { ok: true };
}

export async function unsubscribePush(endpoint: string) {
  const session = await requireAuth();
  const venueId = await getActiveVenueId();
  await removeSubscription({
    userId: session.user.id,
    endpoint,
    venueId: venueId ?? undefined,
  });
  return { ok: true };
}

export async function updatePushPreferences(prefs: PushPreferenceFlags) {
  const parsed = pushPreferencesSchema.parse(prefs);
  const { venueId, userId } = await requireActiveVenue();
  await savePreferences(userId, venueId, parsed);
  return { ok: true };
}

export async function sendTestPush() {
  const { venueId, userId } = await requireActiveVenue();
  const result = await sendPushToVenue({
    venueId,
    event: "TEST",
    onlyUserId: userId,
    payload: {
      title: "Notificaciones activadas",
      body: "Así verás los avisos de nuevas reservas en este dispositivo.",
      url: "/dashboard/reservations",
      tag: "push-test",
      event: "TEST",
    },
  });
  return result;
}
