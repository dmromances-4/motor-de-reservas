import { EMPTY_PREFERENCES } from "./preferences";

/**
 * RGPD: derecho de acceso (exportación JSON) y derecho al olvido (anonimización).
 *
 * La anonimización borra todo dato que identifique a la persona pero conserva
 * el registro y sus contadores (visitas, no-shows, gasto, fechas) para que las
 * estadísticas del local no cambien.
 */

export const ANONYMIZED_FIRST_NAME = "Cliente anonimizado";
export const ANONYMIZED_RECIPIENT = "anonimizado";

/** Datos con los que se sobrescribe el cliente. Conserva contadores y fechas. */
export function anonymizedGuestData(guestId: string, now: Date = new Date()) {
  return {
    firstName: ANONYMIZED_FIRST_NAME,
    lastName: `#${guestId.slice(-6).toUpperCase()}`,
    email: null,
    phone: null,
    company: null,
    notes: null,
    allergies: null,
    preferredLanguage: null,
    birthday: null,
    anniversary: null,
    isVip: false,
    preferences: { ...EMPTY_PREFERENCES },
    marketingEmail: false,
    marketingSms: false,
    marketingWhatsapp: false,
    marketingConsentAt: now,
    marketingConsentSource: "MANUAL" as const,
    anonymizedAt: now,
  };
}

/** Datos personales que se limpian en las reservas del cliente (las reservas se conservan). */
export const ANONYMIZED_RESERVATION_DATA = { notes: null, allergies: null } as const;

export const EXPORT_FORMAT_VERSION = 1;

type Jsonable = string | number | boolean | null | Jsonable[] | { [k: string]: Jsonable };

/** Convierte fechas a ISO y elimina `undefined` para un JSON estable. */
export function toJsonable(value: unknown): Jsonable {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(toJsonable);
  if (typeof value === "object") {
    const out: Record<string, Jsonable> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = toJsonable(v);
    }
    return out;
  }
  if (typeof value === "bigint") return value.toString();
  return value as Jsonable;
}

export function exportFileName(guest: { firstName: string; lastName: string | null }, date = new Date()) {
  const slug = `${guest.firstName} ${guest.lastName ?? ""}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `datos-cliente-${slug || "cliente"}-${date.toISOString().slice(0, 10)}.json`;
}
