import type { LegalPage, SiteLocale } from "@/lib/i18n/site";
import * as ca from "./ca";
import * as en from "./en";
import * as es from "./es";
import { LEGAL_EMAIL, LEGAL_ENTITY, LEGAL_VERSION, type LegalEntityKey } from "./entity";
import type { LegalChrome, LegalDoc } from "./types";

export type { LegalBlock, LegalDoc, LegalSection, LegalChrome } from "./types";
export { LEGAL_EMAIL, LEGAL_VERSION, legalHasPending } from "./entity";

const BY_LANG = { ca, es, en } as const;

export function legalChrome(lang: SiteLocale): LegalChrome {
  return BY_LANG[lang].chrome;
}

export function getLegalDoc(lang: SiteLocale, page: LegalPage, opts: { venue?: boolean } = {}): LegalDoc {
  const mod = BY_LANG[lang];
  switch (page) {
    case "avis-legal":
      return mod.legalNotice;
    case "condicions":
      return mod.terms;
    case "encarregat-tractament":
      return mod.dpa;
    case "privacidad":
      return mod.privacy(Boolean(opts.venue));
  }
}

/** Valores de las variables {{…}} de los textos legales. */
export function legalVars(
  lang: SiteLocale,
  extra: Record<string, string> = {},
): Record<string, string> {
  const pending = legalChrome(lang).pending;
  const vars: Record<string, string> = { email: LEGAL_EMAIL, version: LEGAL_VERSION };
  for (const key of Object.keys(LEGAL_ENTITY) as LegalEntityKey[]) {
    vars[key] = LEGAL_ENTITY[key]?.trim() || pending[key];
  }
  return { ...vars, ...extra };
}

/** Sustituye {{var}} por su valor (las variables desconocidas se dejan tal cual). */
export function fillLegalText(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (m, key: string) => (key in vars ? vars[key] : m));
}
