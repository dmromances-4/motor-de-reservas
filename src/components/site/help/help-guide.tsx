import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight, Clock, Info, Lightbulb, Mail, Target, UserCheck } from "lucide-react";
import { ContactForm } from "@/components/site/contact-form";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { HelpText } from "@/components/site/help/help-text";
import { PUBLIC_CONTACT_EMAIL, getSiteDictionary } from "@/content/site";
import {
  getHelpGuide,
  getHelpPack,
  guidesInCategory,
  helpPath,
  readingMinutes,
  type HelpBlock,
  type HelpGuide as HelpGuideData,
} from "@/content/help";
import type { SiteLocale } from "@/lib/i18n/site";

function Block({ block, lang }: { block: HelpBlock; lang: SiteLocale }) {
  if (typeof block === "string") {
    return (
      <p>
        <HelpText text={block} lang={lang} />
      </p>
    );
  }
  if ("steps" in block) {
    return (
      <ol className="space-y-3">
        {block.steps.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span
              aria-hidden
              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-xs font-semibold text-white"
            >
              {i + 1}
            </span>
            <span className="min-w-0">
              <HelpText text={step} lang={lang} />
            </span>
          </li>
        ))}
      </ol>
    );
  }
  if ("list" in block) {
    return (
      <ul className="list-disc space-y-1.5 pl-5 marker:text-[var(--teal-deep)]">
        {block.list.map((item, i) => (
          <li key={i}>
            <HelpText text={item} lang={lang} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <p className="flex gap-3 rounded-2xl border border-[#f3d48a] bg-[#fff8e6] p-4 text-[#5c3d00]">
      <Info aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
      <span className="min-w-0">
        <HelpText text={block.note} lang={lang} />
      </span>
    </p>
  );
}

/** Página de una guía del centro de ayuda. */
export function HelpGuide({ lang, guide }: { lang: SiteLocale; guide: HelpGuideData }) {
  const t = getSiteDictionary(lang);
  const { chrome } = getHelpPack(lang);
  const category = chrome.categories.find((c) => c.id === guide.category)!;
  const siblings = guidesInCategory(lang, guide.category).filter((g) => g.id !== guide.id);
  const related = guide.related.map((id) => getHelpGuide(lang, id));

  return (
    <>
      <SiteHeader lang={lang} t={t} langHref={(l) => helpPath(l, guide.id)} />
      <main id="contingut" className="px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        <div className="mx-auto max-w-6xl">
          <nav aria-label={chrome.breadcrumbHome} className="text-sm text-[var(--muted)]">
            <ol className="flex flex-wrap items-center gap-1">
              <li>
                <Link href={helpPath(lang)} className="rounded hover:text-[var(--ink)] hover:underline">
                  {chrome.breadcrumbHome}
                </Link>
              </li>
              <li aria-hidden>
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li>{category.title}</li>
            </ol>
          </nav>

          <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
            <article className="min-w-0">
              <header>
                <h1 className="font-display text-3xl font-semibold leading-tight text-[var(--ink)] sm:text-4xl">{guide.title}</h1>
                <p className="mt-3 text-lg text-[var(--muted)]">{guide.description}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-[var(--muted)]">
                  <Clock aria-hidden className="h-3.5 w-3.5" /> {chrome.readTime(readingMinutes(guide))}
                </p>
              </header>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <section aria-labelledby="g-purpose" className="rounded-2xl bg-[var(--teal-soft)] p-5">
                  <h2 id="g-purpose" className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                    <Target aria-hidden className="h-4 w-4 text-[var(--teal-deep)]" /> {chrome.purpose}
                  </h2>
                  <p className="mt-2 text-[15px] text-[var(--text)]">
                    <HelpText text={guide.purpose} lang={lang} />
                  </p>
                </section>
                <section aria-labelledby="g-roles" className="rounded-2xl bg-[var(--indigo-soft)] p-5">
                  <h2 id="g-roles" className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                    <UserCheck aria-hidden className="h-4 w-4 text-[var(--indigo-deep)]" /> {chrome.whoCan}
                  </h2>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {guide.roles.map((r) => (
                      <li key={r} className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--indigo-deep)]">
                        {chrome.roleNames[r]}
                      </li>
                    ))}
                  </ul>
                  {guide.rolesNote && (
                    <p className="mt-2 text-sm text-[var(--text)]">
                      <HelpText text={guide.rolesNote} lang={lang} />
                    </p>
                  )}
                </section>
              </div>

              <div className="mt-10 space-y-10 text-[15px] leading-relaxed text-[var(--text)] sm:text-base">
                {guide.sections.map((section) => (
                  <section key={section.id} id={section.id} aria-labelledby={`h-${section.id}`} className="scroll-mt-24 space-y-4">
                    <h2 id={`h-${section.id}`} className="font-display text-xl font-semibold text-[var(--ink)] sm:text-2xl">
                      {section.h}
                    </h2>
                    {section.blocks.map((block, i) => (
                      <Block key={i} block={block} lang={lang} />
                    ))}
                  </section>
                ))}

                {guide.id === "support" && (
                  <div className="shadow-soft rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-8">
                    <ContactForm lang={lang} t={t.contact} />
                  </div>
                )}

                <section aria-labelledby="g-tips" className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <h2 id="g-tips" className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                    <Lightbulb aria-hidden className="h-5 w-5 text-[#c99400]" /> {chrome.tips}
                  </h2>
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-[var(--teal-deep)]">
                    {guide.tips.map((tip, i) => (
                      <li key={i}>
                        <HelpText text={tip} lang={lang} />
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <section aria-labelledby="g-related" className="mt-12">
                <h2 id="g-related" className="font-display text-lg font-semibold text-[var(--ink)]">
                  {chrome.related}
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {related.map((g) => (
                    <li key={g.id}>
                      <Link
                        href={helpPath(lang, g.id)}
                        className="group flex h-full items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 hover:border-[var(--teal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-[var(--ink)]">{g.title}</span>
                          <span className="mt-1 block text-sm text-[var(--muted)]">{g.description}</span>
                        </span>
                        <ArrowRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted)] group-hover:text-[var(--teal-deep)]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>

              {guide.id !== "support" && (
                <aside className="mt-10 flex flex-col gap-4 rounded-3xl bg-[var(--ink)] px-6 py-6 text-white sm:flex-row sm:items-center">
                  <Mail aria-hidden className="h-7 w-7 shrink-0 text-[var(--teal)]" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-semibold">{chrome.stillStuck}</p>
                    <p className="text-sm text-white/75">
                      {chrome.stillStuckBody} {chrome.writeUs}{" "}
                      <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="break-all font-medium text-white underline underline-offset-4">
                        {PUBLIC_CONTACT_EMAIL}
                      </a>
                    </p>
                  </div>
                  <Link
                    href={helpPath(lang, "support", "contacto")}
                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--teal-deep)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    {chrome.contactCta}
                  </Link>
                </aside>
              )}

              <p className="mt-10">
                <Link href={helpPath(lang)} className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink)] hover:underline">
                  <ArrowLeft aria-hidden className="h-4 w-4" /> {chrome.backToHelp}
                </Link>
              </p>
            </article>

            <aside className="hidden lg:block">
              <div className="sticky top-24 space-y-8">
                <nav aria-labelledby="g-toc">
                  <h2 id="g-toc" className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink)]">
                    {chrome.onThisPage}
                  </h2>
                  <ul className="mt-3 space-y-1.5 border-l border-[var(--line)] text-sm">
                    {guide.sections.map((s) => (
                      <li key={s.id}>
                        <a href={`#${s.id}`} className="-ml-px block border-l border-transparent pl-3 text-[var(--muted)] hover:border-[var(--teal)] hover:text-[var(--ink)]">
                          {s.h}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
                {siblings.length > 0 && (
                  <nav aria-labelledby="g-siblings">
                    <h2 id="g-siblings" className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink)]">
                      {category.title}
                    </h2>
                    <ul className="mt-3 space-y-1.5 text-sm">
                      {siblings.map((g) => (
                        <li key={g.id}>
                          <Link href={helpPath(lang, g.id)} className="text-[var(--muted)] hover:text-[var(--ink)] hover:underline">
                            {g.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}
              </div>
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter lang={lang} t={t} />
    </>
  );
}
