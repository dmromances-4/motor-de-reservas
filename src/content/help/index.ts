import { SITE_LOCALES, SITE_LOCALE_LABELS, type SiteLocale } from "@/lib/i18n/site";
import { ca } from "./ca";
import { en } from "./en";
import { es } from "./es";
import type { HelpBlock, HelpCategoryId, HelpGuide, HelpGuideId, HelpLanguagePack } from "./types";

export type { HelpBlock, HelpCategory, HelpChrome, HelpGuide, HelpGuideId, HelpRole, HelpSection } from "./types";
export { HELP_CATEGORY_IDS, HELP_GUIDE_IDS } from "./types";

const PACKS: Record<SiteLocale, HelpLanguagePack> = { ca, es, en };

/**
 * Ruta pública del centro de ayuda en cada idioma. La carpeta real es
 * src/app/(site)/[lang]/ajuda; next.config.ts reescribe /es/ayuda y /en/help.
 */
export const HELP_BASE: Record<SiteLocale, string> = { ca: "/ajuda", es: "/es/ayuda", en: "/en/help" };

/**
 * El panel (/dashboard) está escrito en castellano: sus enlaces de ayuda
 * abren la guía en ese idioma. Si el panel se traduce, cambiar aquí.
 */
export const PANEL_HELP_LOCALE: SiteLocale = "es";

export function getHelpPack(lang: SiteLocale): HelpLanguagePack {
  return PACKS[lang];
}

export function getHelpGuide(lang: SiteLocale, id: HelpGuideId): HelpGuide {
  const guide = PACKS[lang].guides.find((g) => g.id === id);
  if (!guide) throw new Error(`Guía de ayuda inexistente: ${lang}/${id}`);
  return guide;
}

export function findHelpGuideBySlug(lang: SiteLocale, slug: string): HelpGuide | null {
  return PACKS[lang].guides.find((g) => g.slug === slug) ?? null;
}

export function guidesInCategory(lang: SiteLocale, category: HelpCategoryId): HelpGuide[] {
  return PACKS[lang].guides.filter((g) => g.category === category);
}

/** URL pública del índice (sin `id`) o de una guía, con ancla opcional. */
export function helpPath(lang: SiteLocale, id?: HelpGuideId, anchor?: string): string {
  const base = HELP_BASE[lang];
  if (!id) return base;
  return `${base}/${getHelpGuide(lang, id).slug}${anchor ? `#${anchor}` : ""}`;
}

/** Enlace de ayuda desde el panel (idioma del panel). */
export function panelHelpHref(id?: HelpGuideId, anchor?: string): string {
  return helpPath(PANEL_HELP_LOCALE, id, anchor);
}

/** hreflang → ruta, para `alternates.languages` y el sitemap. */
export function helpAlternates(id?: HelpGuideId): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of SITE_LOCALES) out[SITE_LOCALE_LABELS[l].hreflang] = helpPath(l, id);
  out["x-default"] = helpPath("ca", id);
  return out;
}

/**
 * Resuelve el destino de un enlace del contenido: `guide:<id>[#ancla]` pasa a
 * la URL de esa guía en el idioma; el resto se deja tal cual. Devuelve null si
 * la guía no existe (lo detecta el test).
 */
export function resolveHelpHref(lang: SiteLocale, href: string): string | null {
  if (!href.startsWith("guide:")) return href;
  const [id, anchor] = href.slice("guide:".length).split("#");
  const guide = PACKS[lang].guides.find((g) => g.id === id);
  if (!guide) return null;
  if (anchor && !guide.sections.some((s) => s.id === anchor)) return null;
  return helpPath(lang, guide.id, anchor);
}

/** Todos los textos de una guía (para buscar y para validar enlaces). */
export function guideTexts(guide: HelpGuide): string[] {
  const fromBlock = (b: HelpBlock): string[] =>
    typeof b === "string" ? [b] : "steps" in b ? b.steps : "list" in b ? b.list : [b.note];
  return [
    guide.title,
    guide.description,
    guide.purpose,
    guide.rolesNote ?? "",
    ...guide.sections.flatMap((s) => [s.h, ...s.blocks.flatMap(fromBlock)]),
    ...guide.tips,
  ];
}

/** Quita el formato `**…**` y `[texto](destino)` para mostrar o buscar. */
export function plainHelpText(text: string): string {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*/g, "");
}

/** Minutos de lectura aproximados (200 palabras por minuto). */
export function readingMinutes(guide: HelpGuide): number {
  const words = guideTexts(guide).join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Índice ligero para el buscador del cliente. */
export type HelpSearchEntry = {
  id: HelpGuideId;
  href: string;
  title: string;
  description: string;
  category: string;
  /** Texto normalizado (minúsculas, sin acentos) en el que se busca. */
  haystack: string;
};

export function normalizeForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export function helpSearchIndex(lang: SiteLocale): HelpSearchEntry[] {
  const pack = PACKS[lang];
  return pack.guides.map((g) => ({
    id: g.id,
    href: helpPath(lang, g.id),
    title: g.title,
    description: g.description,
    category: pack.chrome.categories.find((c) => c.id === g.category)?.title ?? "",
    haystack: normalizeForSearch(plainHelpText([...guideTexts(g), ...g.keywords].join(" "))),
  }));
}
