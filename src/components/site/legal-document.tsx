import Link from "next/link";
import { Fragment } from "react";
import { FileWarning } from "lucide-react";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getSiteDictionary } from "@/content/site";
import {
  LEGAL_VERSION,
  fillLegalText,
  getLegalDoc,
  legalChrome,
  legalHasPending,
  legalVars,
} from "@/content/legal";
import { LEGAL_PAGES, localePath, type LegalPage, type SiteLocale } from "@/lib/i18n/site";

/** Resalta los marcadores [PENDENT: …] para que se vean al revisar. */
function WithPending({ text }: { text: string }) {
  const parts = text.split(/(\[PENDENT:[^\]]*\])/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("[PENDENT:") ? (
          <mark key={i} className="rounded bg-[#fff1d6] px-1 font-medium text-[#7a4f00]">
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

export function LegalDocument({
  lang,
  page,
  venue,
  query = "",
}: {
  lang: SiteLocale;
  page: LegalPage;
  /** Restaurante concreto (solo privacidad con ?local=). */
  venue?: { name: string; details: string } | null;
  query?: string;
}) {
  const t = getSiteDictionary(lang);
  const chrome = legalChrome(lang);
  const doc = getLegalDoc(lang, page, { venue: Boolean(venue) });
  const vars = legalVars(lang, venue ? { venue: venue.name, venueDetails: venue.details } : {});
  const fill = (s: string) => fillLegalText(s, vars);
  const titles: Record<LegalPage, string> = {
    "avis-legal": t.footer.legalNotice,
    condicions: t.footer.terms,
    "encarregat-tractament": t.footer.dpa,
    privacidad: t.footer.privacy,
  };

  return (
    <>
      <SiteHeader lang={lang} t={t} path={`/${page}`} query={query} />
      <main id="contingut" className="px-4 py-10 sm:px-6 sm:py-14">
        <article className="shadow-soft mx-auto max-w-3xl rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 text-[15px] leading-relaxed text-[var(--text)] sm:p-10">
          {legalHasPending() && (
            <div role="note" className="mb-8 flex gap-3 rounded-2xl border border-[#f3d48a] bg-[#fff8e6] p-4 text-sm text-[#5c3d00]">
              <FileWarning aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">{chrome.draftTitle}</p>
                <p className="mt-1">{chrome.draftBody}</p>
              </div>
            </div>
          )}
          <header className="space-y-2 border-b border-[var(--line)] pb-6">
            <h1 className="font-display text-3xl font-semibold text-[var(--ink)]">{doc.title}</h1>
            <p className="text-[var(--muted)]">{venue ? `${doc.description} · ${venue.name}` : doc.description}</p>
            <p className="text-xs text-[var(--muted)]">
              {chrome.version} {LEGAL_VERSION}
            </p>
          </header>
          <div className="mt-6 space-y-8">
            {doc.sections.map((section) => (
              <section key={section.h} className="space-y-3">
                <h2 className="font-display text-lg font-semibold text-[var(--ink)]">{section.h}</h2>
                {section.blocks.map((block, i) =>
                  typeof block === "string" ? (
                    <p key={i}>
                      <WithPending text={fill(block)} />
                    </p>
                  ) : (
                    <ul key={i} className="list-disc space-y-1.5 pl-5">
                      {block.list.map((item, j) => (
                        <li key={j}>
                          <WithPending text={fill(item)} />
                        </li>
                      ))}
                    </ul>
                  ),
                )}
              </section>
            ))}
          </div>
          <nav aria-labelledby="legal-other" className="mt-10 border-t border-[var(--line)] pt-6">
            <h2 id="legal-other" className="text-sm font-semibold text-[var(--ink)]">
              {chrome.otherDocs}
            </h2>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {LEGAL_PAGES.filter((p) => p !== page).map((p) => (
                <li key={p}>
                  <Link
                    href={localePath(lang, `/${p}`)}
                    className="font-medium text-[var(--ink)] underline decoration-[var(--line-strong)] underline-offset-4 hover:decoration-[var(--teal)]"
                  >
                    {titles[p]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </article>
      </main>
      <SiteFooter lang={lang} t={t} />
    </>
  );
}
