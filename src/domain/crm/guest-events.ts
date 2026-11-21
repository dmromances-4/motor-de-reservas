import type { ConsentSource, Prisma } from "@/generated/prisma/client";
import type { ConsentFlags } from "./consent";

/**
 * Historial de la ficha (`GuestEvent`). Tipos:
 * CONSENT_CHANGED, MERGED, PREFERENCES_UPDATED, ANONYMIZED, DATA_EXPORTED.
 */
export type GuestEventType =
  | "CONSENT_CHANGED"
  | "MERGED"
  | "PREFERENCES_UPDATED"
  | "ANONYMIZED"
  | "DATA_EXPORTED";

const NO_CONSENT: ConsentFlags = { marketingEmail: false, marketingSms: false, marketingWhatsapp: false };

/**
 * Evento de cambio de consentimiento a partir de los datos que se van a
 * guardar (salida de `consentChangeData` o el opt-in del widget). Devuelve null
 * si no hay cambio real de algún canal.
 */
export function consentEvent(
  previous: ConsentFlags | null,
  change: Partial<ConsentFlags> & { marketingConsentSource?: ConsentSource | null },
  actorName?: string | null,
): { type: GuestEventType; data: Prisma.InputJsonObject; actorName: string | null } | null {
  const prev = previous ?? NO_CONSENT;
  const next: ConsentFlags = {
    marketingEmail: change.marketingEmail ?? prev.marketingEmail,
    marketingSms: change.marketingSms ?? prev.marketingSms,
    marketingWhatsapp: change.marketingWhatsapp ?? prev.marketingWhatsapp,
  };
  const changed = (Object.keys(next) as (keyof ConsentFlags)[]).filter((k) => next[k] !== prev[k]);
  if (!changed.length) return null;
  return {
    type: "CONSENT_CHANGED",
    data: { ...next, source: change.marketingConsentSource ?? "MANUAL", changed },
    actorName: actorName ?? null,
  };
}
