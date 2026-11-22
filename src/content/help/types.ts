/**
 * Centro de ayuda de Taula Plena: tipos del contenido (ca / es / en).
 *
 * Cada idioma exporta las mismas guías (mismos `id`) con su propio `slug`.
 * En los textos se admite un mínimo de formato:
 * - `**negrita**` (nombres de botones y pantallas, tal como salen en el panel).
 * - `[texto](guide:<id>)` para enlazar a otra guía del mismo idioma.
 * - `[texto](guide:<id>#<ancla>)` para enlazar a una sección concreta.
 * - `[texto](/dashboard/…)` para abrir una pantalla del panel.
 * - `[texto](mailto:…)` y `[texto](https://…)`.
 */

export const HELP_GUIDE_IDS = [
  "getting-started",
  "account",
  "schedules",
  "availability",
  "policies",
  "widget",
  "reservations",
  "floor-plan",
  "guests",
  "communications",
  "team",
  "analytics",
  "support",
] as const;
export type HelpGuideId = (typeof HELP_GUIDE_IDS)[number];

export const HELP_CATEGORY_IDS = ["start", "setup", "service", "customers", "business", "support"] as const;
export type HelpCategoryId = (typeof HELP_CATEGORY_IDS)[number];

/** Roles del local (Propietario = OWNER, Encargado = MANAGER, Sala = HOST). */
export type HelpRole = "owner" | "manager" | "host";

export type HelpBlock =
  | string
  /** Pasos numerados. */
  | { steps: string[] }
  /** Lista sin numerar. */
  | { list: string[] }
  /** Recuadro de aviso o consejo destacado. */
  | { note: string };

export type HelpSection = {
  /** Ancla estable (sin acentos), igual en los tres idiomas. */
  id: string;
  h: string;
  blocks: HelpBlock[];
};

export type HelpGuide = {
  id: HelpGuideId;
  slug: string;
  category: HelpCategoryId;
  title: string;
  /** Una frase: tarjeta del índice y meta description. */
  description: string;
  /** Quién puede hacerlo (o "todos"). */
  roles: HelpRole[];
  /** Matiz sobre los roles (p. ej. "Sala solo consulta"). */
  rolesNote?: string;
  /** "Para qué sirve". */
  purpose: string;
  sections: HelpSection[];
  tips: string[];
  related: HelpGuideId[];
  /** Palabras extra para el buscador (sinónimos). */
  keywords: string[];
};

export type HelpCategory = { id: HelpCategoryId; title: string; description: string };

/** Textos fijos de las páginas de ayuda. */
export type HelpChrome = {
  /** Segmento de la URL: ajuda / ayuda / help. */
  basePath: string;
  metaTitle: string;
  metaDescription: string;
  kicker: string;
  title: string;
  lead: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchEmpty: string;
  searchClear: string;
  searchResults: (n: number) => string;
  panelNote: string;
  categories: HelpCategory[];
  breadcrumbHome: string;
  whoCan: string;
  roleNames: Record<HelpRole, string>;
  purpose: string;
  tips: string;
  related: string;
  onThisPage: string;
  openPanel: string;
  stillStuck: string;
  stillStuckBody: string;
  contactCta: string;
  writeUs: string;
  backToHelp: string;
  readTime: (min: number) => string;
};

export type HelpLanguagePack = { chrome: HelpChrome; guides: HelpGuide[] };
