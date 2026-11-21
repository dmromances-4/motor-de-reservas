import { prisma } from "@/lib/prisma";
import {
  checkStoredKey,
  DEFAULT_RATE_LIMIT,
  generateApiKey,
  hashApiKey,
  parseApiKey,
  shouldTouchLastUsed,
  type ApiKeyModeValue,
} from "./keys";
import { normalizeScopes, type ApiScope } from "./scopes";

export class ApiKeyError extends Error {}

export type AuthenticatedApiKey = {
  id: string;
  venueId: string;
  name: string;
  mode: ApiKeyModeValue;
  prefix: string;
  scopes: ApiScope[];
  rateLimitPerMinute: number;
  livemode: boolean;
};

export async function listApiKeys(venueId: string) {
  return prisma.apiKey.findMany({
    where: { venueId },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      mode: true,
      prefix: true,
      scopes: true,
      rateLimitPerMinute: true,
      lastUsedAt: true,
      expiresAt: true,
      revokedAt: true,
      createdAt: true,
    },
  });
}

/** Crea una clave y devuelve el secreto en claro UNA sola vez. */
export async function createApiKey(params: {
  venueId: string;
  name: string;
  mode: ApiKeyModeValue;
  scopes: string[];
  createdById?: string;
  rateLimitPerMinute?: number;
  rotatedFromId?: string;
}) {
  const name = params.name.trim().slice(0, 80);
  if (!name) throw new ApiKeyError("El nombre es obligatorio");
  const scopes = normalizeScopes(params.scopes);
  if (!scopes.length) throw new ApiKeyError("Elige al menos un permiso");
  const generated = generateApiKey(params.mode);
  const row = await prisma.apiKey.create({
    data: {
      venueId: params.venueId,
      name,
      mode: params.mode,
      prefix: generated.prefix,
      keyHash: generated.hash,
      scopes,
      rateLimitPerMinute: params.rateLimitPerMinute ?? DEFAULT_RATE_LIMIT[params.mode],
      createdById: params.createdById,
      rotatedFromId: params.rotatedFromId,
    },
  });
  return { id: row.id, prefix: row.prefix, secret: generated.key };
}

export async function revokeApiKey(venueId: string, keyId: string) {
  const res = await prisma.apiKey.updateMany({
    where: { id: keyId, venueId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (res.count === 0) throw new ApiKeyError("Clave no encontrada o ya revocada");
}

/**
 * Rotación: crea una clave nueva con el mismo nombre, modo y permisos; la
 * antigua sigue funcionando `graceHours` (0 = se revoca en el acto).
 */
export async function rotateApiKey(
  venueId: string,
  keyId: string,
  opts: { graceHours?: number; createdById?: string } = {},
) {
  const old = await prisma.apiKey.findFirst({
    where: { id: keyId, venueId, revokedAt: null },
  });
  if (!old) throw new ApiKeyError("Clave no encontrada o ya revocada");
  const created = await createApiKey({
    venueId,
    name: old.name,
    mode: old.mode,
    scopes: old.scopes,
    rateLimitPerMinute: old.rateLimitPerMinute,
    createdById: opts.createdById,
    rotatedFromId: old.id,
  });
  const grace = Math.max(0, Math.min(opts.graceHours ?? 24, 24 * 7));
  await prisma.apiKey.update({
    where: { id: old.id },
    data:
      grace === 0
        ? { revokedAt: new Date() }
        : { expiresAt: new Date(Date.now() + grace * 3_600_000) },
  });
  return created;
}

/**
 * Autentica una clave presentada. Devuelve null ante cualquier problema, sin
 * distinguir el motivo hacia fuera para no dar pistas.
 */
export async function authenticateApiKey(
  raw: string | null,
): Promise<AuthenticatedApiKey | null> {
  const parsed = parseApiKey(raw);
  if (!parsed) return null;
  const stored = await prisma.apiKey.findUnique({
    where: { keyHash: hashApiKey(parsed.key) },
    include: { venue: { select: { isActive: true } } },
  });
  if (!stored || !stored.venue.isActive) return null;
  if (!checkStoredKey(stored, parsed).ok) return null;

  if (shouldTouchLastUsed(stored.lastUsedAt)) {
    // No bloquea la petición ni la rompe si falla.
    prisma.apiKey
      .update({ where: { id: stored.id }, data: { lastUsedAt: new Date() } })
      .catch(() => undefined);
  }

  return {
    id: stored.id,
    venueId: stored.venueId,
    name: stored.name,
    mode: stored.mode,
    prefix: stored.prefix,
    scopes: normalizeScopes(stored.scopes),
    rateLimitPerMinute: stored.rateLimitPerMinute,
    livemode: stored.mode === "LIVE",
  };
}
