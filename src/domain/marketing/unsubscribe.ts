import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { consentChangeData, type ConsentFlags, type MarketingChannel } from "@/domain/crm/consent";
import { consentEvent } from "@/domain/crm/guest-events";

/**
 * Baja de comunicaciones comerciales sin iniciar sesión (LSSI art. 20/22).
 *
 * Cada campaña lleva un enlace firmado (HMAC) por cliente + local + canal:
 * `<guestId>.<venueId>.<canal>.<firma>`. No caduca (una baja tiene que
 * funcionar aunque el email sea antiguo) ni se guarda en la base. La firma
 * usa RESERVATION_LINK_SECRET (o AUTH_SECRET), igual que los enlaces de
 * reserva, con un propósito distinto para que no sean intercambiables.
 */

const CHANNEL_CODES: Record<MarketingChannel, string> = { EMAIL: "e", SMS: "s", WHATSAPP: "w" };
const CODE_CHANNELS: Record<string, MarketingChannel> = { e: "EMAIL", s: "SMS", w: "WHATSAPP" };
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export const CHANNEL_FLAG: Record<MarketingChannel, keyof ConsentFlags> = {
  EMAIL: "marketingEmail",
  SMS: "marketingSms",
  WHATSAPP: "marketingWhatsapp",
};

export const CHANNEL_LABELS: Record<MarketingChannel, string> = {
  EMAIL: "email",
  SMS: "SMS",
  WHATSAPP: "WhatsApp",
};

function unsubscribeSecret(): string {
  const secret = process.env.RESERVATION_LINK_SECRET || process.env.AUTH_SECRET;
  if (!secret) throw new Error("UNSUBSCRIBE_SECRET_MISSING");
  return secret;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(`unsubscribe:${payload}`).digest("base64url");
}

export type UnsubscribeTarget = { guestId: string; venueId: string; channel: MarketingChannel };

export function createUnsubscribeToken(target: UnsubscribeTarget, secret = unsubscribeSecret()): string {
  if (!ID_RE.test(target.guestId) || !ID_RE.test(target.venueId)) throw new Error("INVALID_ID");
  const payload = `${target.guestId}.${target.venueId}.${CHANNEL_CODES[target.channel]}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyUnsubscribeToken(
  token: string | null | undefined,
  secret = unsubscribeSecret(),
): UnsubscribeTarget | null {
  if (!token || token.length > 300) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [guestId, venueId, code, signature] = parts;
  const channel = CODE_CHANNELS[code];
  if (!channel || !ID_RE.test(guestId) || !ID_RE.test(venueId) || !signature) return null;
  const expected = Buffer.from(sign(`${guestId}.${venueId}.${code}`, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { guestId, venueId, channel };
}

/** Página pública de baja (con botón de confirmación). */
export function buildUnsubscribeUrl(token: string, baseUrl: string): string {
  return `${baseUrl.replace(/\/$/, "")}/baja/${encodeURIComponent(token)}`;
}

/** Endpoint de baja en un clic (RFC 8058) para la cabecera List-Unsubscribe. */
export function buildOneClickUnsubscribeUrl(token: string, baseUrl: string): string {
  return `${baseUrl.replace(/\/$/, "")}/api/unsubscribe?token=${encodeURIComponent(token)}`;
}

/** Cabeceras de baja de un email comercial (Gmail/Yahoo las exigen a remitentes masivos). */
export function listUnsubscribeHeaders(token: string, baseUrl: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${buildOneClickUnsubscribeUrl(token, baseUrl)}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

export type UnsubscribeInfo = {
  target: UnsubscribeTarget;
  venueName: string;
  /** Canal ya dado de baja (no hay nada que hacer). */
  alreadyUnsubscribed: boolean;
  /** Algún otro canal con consentimiento todavía activo. */
  otherChannels: MarketingChannel[];
};

/** Datos para la página de baja. null si el enlace no es válido. */
export async function inspectUnsubscribeToken(token: string | undefined): Promise<UnsubscribeInfo | null> {
  const target = verifyUnsubscribeToken(token);
  if (!target) return null;
  const guest = await prisma.guest.findFirst({
    where: { id: target.guestId, venueId: target.venueId },
    select: {
      marketingEmail: true,
      marketingSms: true,
      marketingWhatsapp: true,
      venue: { select: { name: true } },
    },
  });
  if (!guest) return null;
  const otherChannels = (Object.keys(CHANNEL_FLAG) as MarketingChannel[]).filter(
    (c) => c !== target.channel && guest[CHANNEL_FLAG[c]],
  );
  return {
    target,
    venueName: guest.venue.name,
    alreadyUnsubscribed: !guest[CHANNEL_FLAG[target.channel]],
    otherChannels,
  };
}

export type UnsubscribeResult =
  | { ok: true; venueName: string; channels: MarketingChannel[]; changed: boolean }
  | { ok: false; error: "INVALID_TOKEN" };

/**
 * Da de baja al cliente del canal del enlace (o de todos, si lo pide). Sella
 * marketingConsentAt/Source = GUEST y deja el evento CONSENT_CHANGED en la
 * ficha del CRM. Idempotente: repetir la baja no crea eventos nuevos.
 */
export async function unsubscribeGuest(input: {
  token: string | undefined;
  allChannels?: boolean;
  via: "page" | "one-click";
}): Promise<UnsubscribeResult> {
  const target = verifyUnsubscribeToken(input.token);
  if (!target) return { ok: false, error: "INVALID_TOKEN" };
  const guest = await prisma.guest.findFirst({
    where: { id: target.guestId, venueId: target.venueId },
    select: {
      id: true,
      marketingEmail: true,
      marketingSms: true,
      marketingWhatsapp: true,
      venue: { select: { name: true } },
    },
  });
  if (!guest) return { ok: false, error: "INVALID_TOKEN" };

  const channels: MarketingChannel[] = input.allChannels
    ? ["EMAIL", "SMS", "WHATSAPP"]
    : [target.channel];
  const next: Partial<ConsentFlags> = {};
  for (const c of channels) next[CHANNEL_FLAG[c]] = false;

  const change = consentChangeData(guest, next, "GUEST");
  const event = consentEvent(
    guest,
    change,
    input.via === "one-click"
      ? `Baja en un clic desde el gestor de correo (${CHANNEL_LABELS[target.channel]})`
      : `Enlace de baja de campaña (${CHANNEL_LABELS[target.channel]})`,
  );
  if (event) {
    await prisma.guest.update({
      where: { id: guest.id },
      data: { ...change, events: { create: [event] } },
    });
  }
  return { ok: true, venueName: guest.venue.name, channels, changed: Boolean(event) };
}
