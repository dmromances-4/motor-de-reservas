/** Normalización de datos de contacto para deduplicar clientes. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim().toLowerCase();
  return v ? v : null;
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email);
}

/**
 * Normaliza un teléfono a un formato comparable tipo E.164 (`+34600111222`).
 * - Quita espacios, puntos, guiones y paréntesis.
 * - `00` inicial se convierte en `+`.
 * - Números nacionales de 9 dígitos reciben el prefijo por defecto (España).
 * Devuelve null si no quedan al menos 6 dígitos.
 */
export function normalizePhone(
  raw: string | null | undefined,
  defaultCountryCode = "34",
): string | null {
  if (!raw) return null;
  let v = raw.trim().replace(/[\s().\-/]/g, "");
  if (v.startsWith("00")) v = `+${v.slice(2)}`;
  const hasPlus = v.startsWith("+");
  const digits = v.replace(/\D/g, "");
  if (digits.length < 6) return null;
  if (hasPlus) return `+${digits}`;
  if (defaultCountryCode && digits.length === 9) {
    return `+${defaultCountryCode}${digits}`;
  }
  if (defaultCountryCode && digits.startsWith(defaultCountryCode) && digits.length === 9 + defaultCountryCode.length) {
    return `+${digits}`;
  }
  return digits;
}

const TRUTHY = new Set(["si", "sí", "s", "yes", "y", "true", "1", "x", "ok", "verdadero", "acepta", "aceptado"]);
const FALSY = new Set(["no", "n", "false", "0", "falso", "rechaza", "rechazado"]);

/** Interpreta una celda de consentimiento: true/false o null si está vacía o no se reconoce. */
export function parseBooleanCell(raw: string | null | undefined): boolean | null {
  const v = (raw ?? "").trim().toLowerCase();
  if (!v) return null;
  if (TRUTHY.has(v)) return true;
  if (FALSY.has(v)) return false;
  return null;
}

/** Divide una celda de etiquetas por `,`, `|` o `;`. */
export function splitTagCell(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,|;]/)) {
    const name = normalizeTagName(part);
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      out.push(name);
    }
  }
  return out;
}

export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, 40);
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function normalizeTagColor(raw: string | null | undefined, fallback = "#64748b"): string {
  const v = (raw ?? "").trim();
  return HEX_COLOR.test(v) ? v.toLowerCase() : fallback;
}
