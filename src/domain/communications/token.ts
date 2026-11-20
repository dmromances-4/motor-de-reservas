import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Token firmado (HMAC-SHA256) para los enlaces públicos de la reserva
 * (gestionar / cancelar / reconfirmar). Formato: `<reservationId>.<exp>.<firma>`
 * con exp en segundos epoch. No requiere guardar nada en BD.
 */

const DAY_SECONDS = 24 * 60 * 60;
/** El enlace sigue siendo válido hasta 2 días después de la reserva. */
export const TOKEN_GRACE_SECONDS = 2 * DAY_SECONDS;

export function reservationLinkSecret(): string {
  const secret = process.env.RESERVATION_LINK_SECRET || process.env.AUTH_SECRET;
  if (!secret) throw new Error("RESERVATION_LINK_SECRET_MISSING");
  return secret;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createReservationToken(
  reservationId: string,
  reservationDateTime: Date,
  secret: string = reservationLinkSecret(),
): string {
  if (!/^[A-Za-z0-9_-]+$/.test(reservationId)) {
    throw new Error("INVALID_RESERVATION_ID");
  }
  const exp =
    Math.floor(reservationDateTime.getTime() / 1000) + TOKEN_GRACE_SECONDS;
  const payload = `${reservationId}.${exp}`;
  return `${payload}.${sign(payload, secret)}`;
}

export type TokenVerification =
  | { ok: true; reservationId: string; expiresAt: Date }
  | { ok: false; error: "MALFORMED" | "BAD_SIGNATURE" | "EXPIRED" };

export function verifyReservationToken(
  token: string,
  now: Date = new Date(),
  secret: string = reservationLinkSecret(),
): TokenVerification {
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, error: "MALFORMED" };
  const [reservationId, expRaw, signature] = parts;
  if (!reservationId || !/^\d+$/.test(expRaw) || !signature) {
    return { ok: false, error: "MALFORMED" };
  }

  const expected = Buffer.from(sign(`${reservationId}.${expRaw}`, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return { ok: false, error: "BAD_SIGNATURE" };
  }

  const expiresAt = new Date(Number(expRaw) * 1000);
  if (expiresAt.getTime() < now.getTime()) {
    return { ok: false, error: "EXPIRED" };
  }
  return { ok: true, reservationId, expiresAt };
}

export function buildReservationLinks(token: string, baseUrl: string) {
  const base = `${baseUrl.replace(/\/$/, "")}/r/${encodeURIComponent(token)}`;
  return {
    manage: base,
    cancel: `${base}?accion=cancelar`,
    reconfirm: `${base}?accion=reconfirmar`,
  };
}
