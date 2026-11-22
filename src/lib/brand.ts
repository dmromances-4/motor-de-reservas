/**
 * Marca del producto. El dominio NO va aquí: sale de NEXT_PUBLIC_APP_URL /
 * AUTH_URL (ver appBaseUrl en src/lib/google.ts).
 */
export const BRAND_NAME = "Taula Plena";

/** Nombre corto (PWA, pantalla de inicio del móvil). */
export const BRAND_SHORT_NAME = "Taula Plena";

/** Limpia un nombre visible para usarlo en la cabecera From (sin comillas, <>, saltos). */
function sanitizeDisplayName(name: string): string {
  return name.replace(/[\r\n"<>\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

/**
 * Cabecera From de los emails: conserva la DIRECCIÓN de EMAIL_FROM y cambia el
 * nombre visible ("Reservas <x@y>" → "Taula Plena <x@y>").
 * Devuelve null si EMAIL_FROM no está definido.
 */
export function emailFrom(
  displayName: string = BRAND_NAME,
  raw: string | undefined = process.env.EMAIL_FROM,
): string | null {
  const value = raw?.trim();
  if (!value) return null;
  const match = value.match(/<([^>]+)>\s*$/);
  const address = (match ? match[1] : value).trim();
  if (!address.includes("@")) return value;
  const name = sanitizeDisplayName(displayName) || BRAND_NAME;
  return `"${name}" <${address}>`;
}
