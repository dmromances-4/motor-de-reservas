import Link from "next/link";
import { Wordmark } from "@/components/ui/wordmark";
import { PUBLIC_CONTACT_EMAIL, type SiteDictionary } from "@/content/site";
import { helpPath } from "@/content/help";
import { localePath, type SiteLocale } from "@/lib/i18n/site";
import { SECTION_IDS, sectionHref } from "./site-header";

const linkCls =
  "rounded text-[var(--muted)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]";

export function SiteFooter({ lang, t, onLanding = false }: { lang: SiteLocale; t: SiteDictionary; onLanding?: boolean }) {
  return (
    <footer className="border-t border-[var(--line)] bg-[var(--surface)]">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <Wordmark />
          <p className="max-w-xs text-sm text-[var(--muted)]">{t.footer.tagline}</p>
          <p className="text-sm">
            <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className={`${linkCls} font-medium !text-[var(--ink)]`}>
              {PUBLIC_CONTACT_EMAIL}
            </a>
          </p>
        </div>
        <nav aria-labelledby="footer-product">
          <h2 id="footer-product" className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink)]">
            {t.footer.product}
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link className={linkCls} href={`/signup?lang=${lang}`}>
                {t.footer.signup}
              </Link>
            </li>
            <li>
              <Link className={linkCls} href="/login">
                {t.footer.access}
              </Link>
            </li>
            <li>
              <Link className={linkCls} href="/explore">
                {t.footer.explore}
              </Link>
            </li>
            <li>
              <Link className={linkCls} href={helpPath(lang)}>
                {t.footer.help}
              </Link>
            </li>
            <li>
              <a className={linkCls} href={sectionHref(lang, SECTION_IDS.contact, onLanding)}>
                {t.footer.contact}
              </a>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-legal">
          <h2 id="footer-legal" className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink)]">
            {t.footer.legal}
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link className={linkCls} href={localePath(lang, "/avis-legal")}>
                {t.footer.legalNotice}
              </Link>
            </li>
            <li>
              <Link className={linkCls} href={localePath(lang, "/condicions")}>
                {t.footer.terms}
              </Link>
            </li>
            <li>
              <Link className={linkCls} href={localePath(lang, "/encarregat-tractament")}>
                {t.footer.dpa}
              </Link>
            </li>
            <li>
              <Link className={linkCls} href={localePath(lang, "/privacidad")}>
                {t.footer.privacy}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-[var(--line)]">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-[var(--muted)] sm:px-6">
          © 2026 Taula Plena. {t.footer.rights}
        </p>
      </div>
    </footer>
  );
}
