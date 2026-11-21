import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** Token aleatorio de 256 bits en base64url (apto para URL). */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Hash SHA-256 (hex) del token: es lo único que se guarda en base de datos. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Normaliza un email para búsquedas y comparaciones. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET no configurado");
  return secret;
}

function hmac(payload: string, purpose: string): string {
  return createHmac("sha256", authSecret())
    .update(`${purpose}:${payload}`)
    .digest("base64url");
}

/** Firma un objeto JSON (para cookies de corta vida). Formato: payload.firma */
export function signPayload(value: unknown, purpose: string): string {
  const payload = Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
  return `${payload}.${hmac(payload, purpose)}`;
}

/** Verifica y decodifica lo firmado con signPayload; null si no es válido. */
export function verifyPayload<T>(signed: string | undefined, purpose: string): T | null {
  if (!signed) return null;
  const dot = signed.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = signed.slice(0, dot);
  const sig = Buffer.from(signed.slice(dot + 1));
  const expected = Buffer.from(hmac(payload, purpose));
  if (sig.length !== expected.length || !timingSafeEqual(sig, expected)) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

/** Solo rutas internas ("/x"), nunca "//host" ni URLs absolutas. */
export function safeCallbackPath(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}
