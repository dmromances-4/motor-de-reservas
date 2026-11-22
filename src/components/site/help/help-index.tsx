import Link from "next/link";
import { BarChart3, LayoutGrid, LifeBuoy, Mail, Rocket, Settings2, Users, type LucideIcon } from "lucide-react";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { HelpSearch } from "@/components/site/help/help-search";
import { HelpText } from "@/components/site/help/help-text";
import { PUBLIC_CONTACT_EMAIL, getSiteDictionary } from "@/content/site";
import { getHelpPack, guidesInCategory, helpPath, helpSearchIndex, type HelpCategory } from "@/content/help";
import type { SiteLocale } from "@/lib/i18n/site";

const CATEGORY_ICONS: Record<HelpCategory["id"], LucideIcon> = {
  start: Rocket,
  setup: Settings2,
  service: LayoutGrid,
  customers: Users,
  business: BarChart3,
  support: LifeBuoy,
};

/** Índice del centro de ayuda: buscador y guías por categoría. */
export function HelpIndex({ lang }: { lang: SiteLocale }) {
  const t = getSiteDictionary(lang);
  const { chrome } = getHelpPack(lang);
  const entries = helpSearchIndex(lang);

  return (
    <>
      <SiteHeader lang={lang} t={t} langHref={(l) => helpPath(l)} />
      <main id="contingut" className="px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <div className="mx-auto max-w-6xl">
          <header className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--indigo)]">{chrome.kicker}</p>
            <h1 className="font-display mt-3 text-3xl font-semibold text-[var(--ink)] sm:text-5xl">{chrome.title}</h1>
            <p className="mt-4 text-lg text-[var(--muted)]">{chrome.lead}</p>
          </header>

          <HelpSearch
            entries={entries}
            label={chrome.searchLabel}
            placeholder={chrome.searchPlaceholder}
            clearLabel={chrome.searchClear}
            emptyText={
              <>
                {chrome.searchEmpty}{" "}
                <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="font-medium text-[var(--ink)] underline underline-offset-4">
                  {PUBLIC_CONTACT_EMAIL}
                </a>
              </>
            }
            resultsText={{ one: chrome.searchResults(1), many: chrome.searchResults(1000).replace("1000", "{n}") }}
          >
            <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {chrome.categories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id];
                return (
                  <section
                    key={cat.id}
                    aria-labelledby={`cat-${cat.id}`}
                    className="shadow-soft flex flex-col rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--teal-soft)] text-[var(--teal-deep)]">
                        <Icon aria-hidden className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h2 id={`cat-${cat.id}`} className="font-display text-lg font-semibold text-[var(--ink)]">
                          {cat.title}
                        </h2>
                        <p className="text-sm text-[var(--muted)]">{cat.description}</p>
                      </div>
                    </div>
                    <ul className="mt-5 space-y-1 border-t border-[var(--line)] pt-4">
                      {guidesInCategory(lang, cat.id).map((g) => (
                        <li key={g.id}>
                          <Link
                            href={helpPath(lang, g.id)}
                            className="-mx-2 block rounded-xl px-2 py-2 hover:bg-[var(--bg-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
                          >
                            <span className="block font-medium text-[var(--ink)]">{g.title}</span>
                            <span className="mt-0.5 block text-sm text-[var(--muted)]">{g.description}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </HelpSearch>

          <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-[var(--muted)]">
            <HelpText text={chrome.panelNote} lang={lang} />
          </p>

          <aside className="mx-auto mt-10 flex max-w-3xl flex-col items-center gap-4 rounded-3xl bg-[var(--ink)] px-6 py-8 text-center text-white sm:flex-row sm:text-left">
            <Mail aria-hidden className="h-8 w-8 shrink-0 text-[var(--teal)]" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-semibold">{chrome.stillStuck}</p>
              <p className="text-sm text-white/75">
                {chrome.stillStuckBody} {chrome.writeUs}{" "}
                <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="font-medium text-white underline underline-offset-4">
                  {PUBLIC_CONTACT_EMAIL}
                </a>
              </p>
            </div>
            <Link
              href={helpPath(lang, "support", "contacto")}
              className="inline-flex h-11 shrink-0 items-center rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--teal-deep)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {chrome.contactCta}
            </Link>
          </aside>
        </div>
      </main>
      <SiteFooter lang={lang} t={t} />
    </>
  );
}
