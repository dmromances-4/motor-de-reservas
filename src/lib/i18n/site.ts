/**
 * Idiomas de la web pública de Taula Plena (landing y textos legales).
 * Catalán por defecto, sin prefijo (/, /avis-legal…); castellano e inglés con
 * prefijo (/es, /en/condicions…). next.config.ts reescribe las rutas sin
 * prefijo a /ca/… y redirige /ca/… a la versión sin prefijo.
 */
export const SITE_LOCALES = ["ca", "es", "en"] as const;
export type SiteLocale = (typeof SITE_LOCALES)[number];
export const DEFAULT_SITE_LOCALE: SiteLocale = "ca";

export const SITE_LOCALE_LABELS: Record<SiteLocale, { short: string; name: string; hreflang: string; og: string }> = {
  ca: { short: "CA", name: "Català", hreflang: "ca", og: "ca_ES" },
  es: { short: "ES", name: "Castellano", hreflang: "es", og: "es_ES" },
  en: { short: "EN", name: "English", hreflang: "en", og: "en_GB" },
};

export function isSiteLocale(value: unknown): value is SiteLocale {
  return typeof value === "string" && (SITE_LOCALES as readonly string[]).includes(value);
}

export function toSiteLocale(value: unknown): SiteLocale {
  return isSiteLocale(value) ? value : DEFAULT_SITE_LOCALE;
}

/** Ruta pública de `path` ("/" o "/condicions") en el idioma dado. */
export function localePath(lang: SiteLocale, path: string = "/"): string {
  const clean = path === "" ? "/" : path.startsWith("/") ? path : `/${path}`;
  if (lang === DEFAULT_SITE_LOCALE) return clean;
  return clean === "/" ? `/${lang}` : `/${lang}${clean}`;
}

/** Mapa hreflang → ruta para `alternates.languages` (incluye x-default). */
export function languageAlternates(path: string = "/"): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of SITE_LOCALES) out[SITE_LOCALE_LABELS[l].hreflang] = localePath(l, path);
  out["x-default"] = localePath(DEFAULT_SITE_LOCALE, path);
  return out;
}

/** Páginas legales: mismo slug en los tres idiomas. */
export const LEGAL_PAGES = ["avis-legal", "condicions", "encarregat-tractament", "privacidad"] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];
