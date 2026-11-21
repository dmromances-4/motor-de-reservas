import { createHash, randomBytes, timingSafeEqual } from "crypto";

/**
 * Formato de las claves: `mr_<modo>_<secreto>` (p. ej. `mr_live_7Hq…`).
 * - El secreto son 32 caracteres base62 (~190 bits): no hace falta bcrypt,
 *   basta un SHA-256 para guardarlo sin poder recuperarlo.
 * - `prefix` (modo + 8 primeros caracteres del secreto) se guarda en claro
 *   para reconocer la clave en el panel y en los logs.
 */
export type ApiKeyModeValue = "TEST" | "LIVE";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const SECRET_LENGTH = 32;
const KEY_PATTERN = /^mr_(live|test)_([0-9A-Za-z]{32})$/;

export function randomBase62(length: number): string {
  let out = "";
  while (out.length < length) {
    const bytes = randomBytes(length * 2);
    for (const b of bytes) {
      // 248 = 62 * 4 → descarta valores que sesgarían la distribución.
      if (b < 248 && out.length < length) out += ALPHABET[b % 62];
    }
  }
  return out;
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

export function generateApiKey(mode: ApiKeyModeValue): {
  key: string;
  prefix: string;
  hash: string;
} {
  const env = mode === "LIVE" ? "live" : "test";
  const secret = randomBase62(SECRET_LENGTH);
  const key = `mr_${env}_${secret}`;
  return { key, prefix: `mr_${env}_${secret.slice(0, 8)}`, hash: hashApiKey(key) };
}

export function parseApiKey(
  raw: string | null | undefined,
): { key: string; mode: ApiKeyModeValue } | null {
  if (!raw) return null;
  const match = KEY_PATTERN.exec(raw.trim());
  if (!match) return null;
  return { key: match[0], mode: match[1] === "live" ? "LIVE" : "TEST" };
}

/** Extrae la clave de `Authorization: Bearer …` o de `X-API-Key`. */
export function extractApiKey(headers: Headers): string | null {
  const auth = headers.get("authorization");
  if (auth) {
    const [scheme, value] = auth.split(/\s+/, 2);
    if (scheme?.toLowerCase() === "bearer" && value) return value.trim();
  }
  return headers.get("x-api-key")?.trim() || null;
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export type StoredApiKey = {
  id: string;
  venueId: string;
  mode: ApiKeyModeValue;
  keyHash: string;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
};

export type ApiKeyCheck =
  | { ok: true }
  | { ok: false; reason: "revoked" | "expired" | "mode_mismatch" | "hash_mismatch" };

/** Comprobaciones puras sobre una clave encontrada por hash. */
export function checkStoredKey(
  stored: StoredApiKey,
  presented: { key: string; mode: ApiKeyModeValue },
  now: Date = new Date(),
): ApiKeyCheck {
  if (!safeEqual(stored.keyHash, hashApiKey(presented.key))) {
    return { ok: false, reason: "hash_mismatch" };
  }
  if (stored.mode !== presented.mode) return { ok: false, reason: "mode_mismatch" };
  if (stored.revokedAt && stored.revokedAt <= now) return { ok: false, reason: "revoked" };
  if (stored.expiresAt && stored.expiresAt <= now) return { ok: false, reason: "expired" };
  return { ok: true };
}

/** Solo se actualiza `lastUsedAt` como mucho una vez por minuto por clave. */
export function shouldTouchLastUsed(lastUsedAt: Date | null, now: Date = new Date()): boolean {
  return !lastUsedAt || now.getTime() - lastUsedAt.getTime() > 60_000;
}

export const DEFAULT_RATE_LIMIT: Record<ApiKeyModeValue, number> = {
  LIVE: 120,
  TEST: 60,
};
