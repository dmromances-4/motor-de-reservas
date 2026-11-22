import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/ui/wordmark";
import type { SiteDictionary } from "@/content/site";
import { localePath, type SiteLocale } from "@/lib/i18n/site";
import { LanguageSwitcher } from "./language-switcher";

export const SECTION_IDS = {
  features: "funcionalitats",
  how: "com-funciona",
  pricing: "preus",
  faq: "preguntes",
  contact: "contacte",
} as const;

/** Enlace a una sección de la landing desde cualquier página pública. */
export function sectionHref(lang: SiteLocale, id: string, onLanding: boolean): string {
  if (onLanding) return `#${id}`;
  const home = localePath(lang);
  return `${home === "/" ? "" : home}/#${id}`;
}

/** Cabecera de la web pública. `path` = ruta actual sin prefijo de idioma. */
export function SiteHeader({
  lang,
  t,
  path = "/",
  query = "",
  langHref,
}: {
  lang: SiteLocale;
  t: SiteDictionary;
  path?: string;
  query?: string;
  /** Enlace de cada idioma cuando la ruta cambia según el idioma (ayuda). */
  langHref?: (lang: SiteLocale) => string;
}) {
  const onLanding = path === "/";
  const links = [
    [SECTION_IDS.features, t.nav.features],
    [SECTION_IDS.how, t.nav.how],
    [SECTION_IDS.pricing, t.nav.pricing],
    [SECTION_IDS.faq, t.nav.faq],
    [SECTION_IDS.contact, t.nav.contact],
  ] as const;
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--bg)]/90 backdrop-blur-md">
      <a
        href="#contingut"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-[var(--ink)] focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        {t.skipToContent}
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href={localePath(lang)}
          className="shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
        >
          <Wordmark />
        </Link>
        <nav aria-label={t.nav.label} className="hidden lg:block">
          <ul className="flex items-center gap-1 text-sm font-medium text-[var(--muted)]">
            {links.map(([id, label]) => (
              <li key={id}>
                <a
                  href={sectionHref(lang, id, onLanding)}
                  className="rounded-full px-3 py-2 hover:bg-[var(--bg-2)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher lang={lang} path={path} query={query} label={t.nav.language} hrefFor={langHref} />
          <Link
            href="/login"
            className="hidden rounded-full px-3 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--bg-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] sm:inline-flex"
          >
            {t.nav.login}
          </Link>
          <Button asChild size="sm" className="hidden h-9 md:inline-flex">
            <Link href={`/signup?lang=${lang}`}>{t.nav.cta}</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
