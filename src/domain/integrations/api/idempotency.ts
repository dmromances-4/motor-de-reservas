import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "./errors";

/**
 * Idempotency-Key: si un cliente repite un POST con la misma clave (por un
 * timeout, un reintento automático de Zapier…) devolvemos la respuesta guardada
 * en lugar de crear otra reserva. Las claves caducan a las 24 h.
 */
export const IDEMPOTENCY_TTL_MS = 24 * 3_600_000;
const KEY_PATTERN = /^[\x21-\x7e]{1,255}$/;

export type IdempotencyRecord = {
  requestHash: string;
  statusCode: number | null;
  responseBody: unknown;
  expiresAt: Date;
};

export type IdempotencyDecision =
  | { kind: "proceed" }
  | { kind: "replay"; status: number; body: unknown }
  | { kind: "in_progress" }
  | { kind: "reused" };

export type HandlerResult = { status: number; body: unknown };

export function isValidIdempotencyKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

export function hashRequest(method: string, path: string, body: string): string {
  return createHash("sha256").update(`${method.toUpperCase()}\n${path}\n${body}`).digest("hex");
}

export function decideIdempotency(
  existing: IdempotencyRecord | null,
  requestHash: string,
  now: Date = new Date(),
): IdempotencyDecision {
  if (!existing || existing.expiresAt <= now) return { kind: "proceed" };
  if (existing.requestHash !== requestHash) return { kind: "reused" };
  if (existing.statusCode == null) return { kind: "in_progress" };
  return { kind: "replay", status: existing.statusCode, body: existing.responseBody };
}

export interface IdempotencyStore {
  find(scope: string, key: string): Promise<IdempotencyRecord | null>;
  /** Reserva la clave; false si otra petición la ha reservado antes. */
  reserve(
    scope: string,
    key: string,
    data: { method: string; path: string; requestHash: string; expiresAt: Date },
  ): Promise<boolean>;
  complete(scope: string, key: string, result: HandlerResult): Promise<void>;
  release(scope: string, key: string): Promise<void>;
}

export async function runIdempotent(
  store: IdempotencyStore,
  params: { scope: string; key: string; method: string; path: string; body: string },
  handler: () => Promise<HandlerResult>,
  now: Date = new Date(),
): Promise<HandlerResult & { replayed: boolean }> {
  if (!isValidIdempotencyKey(params.key)) {
    throw new ApiError(
      "bad_request",
      "Idempotency-Key no válida: 1-255 caracteres ASCII imprimibles",
    );
  }
  const requestHash = hashRequest(params.method, params.path, params.body);
  const existing = await store.find(params.scope, params.key);
  const decision = decideIdempotency(existing, requestHash, now);

  if (decision.kind === "replay") {
    return { status: decision.status, body: decision.body, replayed: true };
  }
  if (decision.kind === "reused") {
    throw new ApiError(
      "idempotency_key_reused",
      "Esta Idempotency-Key ya se usó con otra petición distinta",
    );
  }
  if (decision.kind === "in_progress") {
    throw new ApiError(
      "idempotency_in_progress",
      "Hay otra petición en curso con la misma Idempotency-Key; reintenta en unos segundos",
    );
  }

  if (existing) await store.release(params.scope, params.key); // caducada
  const reserved = await store.reserve(params.scope, params.key, {
    method: params.method,
    path: params.path,
    requestHash,
    expiresAt: new Date(now.getTime() + IDEMPOTENCY_TTL_MS),
  });
  if (!reserved) {
    throw new ApiError(
      "idempotency_in_progress",
      "Hay otra petición en curso con la misma Idempotency-Key; reintenta en unos segundos",
    );
  }

  try {
    const result = await handler();
    if (result.status >= 500) {
      await store.release(params.scope, params.key);
    } else {
      await store.complete(params.scope, params.key, result);
    }
    return { ...result, replayed: false };
  } catch (e) {
    // Error de validación / dominio: se guarda para que el reintento obtenga
    // la misma respuesta. Errores inesperados: se libera para poder reintentar.
    if (e instanceof ApiError && e.status < 500) {
      await store.complete(params.scope, params.key, { status: e.status, body: e.toJSON() });
    } else {
      await store.release(params.scope, params.key);
    }
    throw e;
  }
}

export const prismaIdempotencyStore: IdempotencyStore = {
  async find(apiKeyId, key) {
    return prisma.apiIdempotencyKey.findUnique({
      where: { apiKeyId_key: { apiKeyId, key } },
      select: { requestHash: true, statusCode: true, responseBody: true, expiresAt: true },
    });
  },
  async reserve(apiKeyId, key, data) {
    try {
      await prisma.apiIdempotencyKey.create({ data: { apiKeyId, key, ...data } });
      return true;
    } catch {
      return false; // violación de unicidad: otra petición la reservó
    }
  },
  async complete(apiKeyId, key, result) {
    await prisma.apiIdempotencyKey.update({
      where: { apiKeyId_key: { apiKeyId, key } },
      data: {
        statusCode: result.status,
        responseBody: (result.body ?? null) as Prisma.InputJsonValue,
      },
    });
  },
  async release(apiKeyId, key) {
    await prisma.apiIdempotencyKey.deleteMany({ where: { apiKeyId, key } });
  },
};

export async function purgeExpiredIdempotencyKeys(now: Date = new Date()) {
  const res = await prisma.apiIdempotencyKey.deleteMany({ where: { expiresAt: { lt: now } } });
  return res.count;
}
