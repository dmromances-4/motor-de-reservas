import { lookup } from "dns/promises";
import { isIP } from "net";

/**
 * Protección SSRF: el servidor vive en una red doméstica (homelab), así que un
 * webhook nunca puede apuntar a direcciones privadas, loopback o de enlace
 * local. Se valida al guardar el endpoint y otra vez al entregar (resolución
 * DNS), y no se siguen redirecciones.
 *
 * Solo para desarrollo: WEBHOOKS_ALLOW_PRIVATE_URLS=true permite http y
 * destinos locales.
 */
export function allowPrivateTargets(): boolean {
  return process.env.WEBHOOKS_ALLOW_PRIVATE_URLS === "true";
}

export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // CGNAT
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (v === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::" || lower === "::1") return true;
    if (lower.startsWith("::ffff:")) return isPrivateAddress(lower.slice(7));
    return (
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe8") ||
      lower.startsWith("fe9") ||
      lower.startsWith("fea") ||
      lower.startsWith("feb") ||
      lower.startsWith("ff")
    );
  }
  return true;
}

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };

/** Validación sintáctica (sin DNS): https, sin credenciales, sin IP privada literal. */
export function checkWebhookUrlSyntax(raw: string, allowPrivate = allowPrivateTargets()): UrlCheck {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, reason: "URL no válida" };
  }
  if (url.protocol !== "https:" && !(allowPrivate && url.protocol === "http:")) {
    return { ok: false, reason: "La URL debe empezar por https://" };
  }
  if (url.username || url.password) {
    return { ok: false, reason: "La URL no puede llevar usuario ni contraseña" };
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!allowPrivate) {
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
      return { ok: false, reason: "No se permiten destinos locales" };
    }
    if (isIP(host) && isPrivateAddress(host)) {
      return { ok: false, reason: "No se permiten direcciones IP privadas" };
    }
  }
  return { ok: true, url };
}

/** Validación completa con resolución DNS (en el momento de la entrega). */
export async function checkWebhookUrl(raw: string): Promise<UrlCheck> {
  const allowPrivate = allowPrivateTargets();
  const syntax = checkWebhookUrlSyntax(raw, allowPrivate);
  if (!syntax.ok || allowPrivate) return syntax;
  const host = syntax.url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return syntax;
  try {
    const addresses = await lookup(host, { all: true, verbatim: true });
    if (!addresses.length) return { ok: false, reason: "El dominio no resuelve" };
    if (addresses.some((a) => isPrivateAddress(a.address))) {
      return { ok: false, reason: "El dominio resuelve a una dirección privada" };
    }
  } catch {
    return { ok: false, reason: "El dominio no resuelve" };
  }
  return syntax;
}
