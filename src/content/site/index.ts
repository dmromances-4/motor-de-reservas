import type { SiteLocale } from "@/lib/i18n/site";
import { ca } from "./ca";
import { en } from "./en";
import { es } from "./es";
import type { SiteDictionary } from "./types";

export type { SiteDictionary } from "./types";

const DICTIONARIES: Record<SiteLocale, SiteDictionary> = { ca, es, en };

export function getSiteDictionary(lang: SiteLocale): SiteDictionary {
  return DICTIONARIES[lang];
}

/** Email público de contacto y legal. */
export const PUBLIC_CONTACT_EMAIL = "hola@taulaplena.com";
