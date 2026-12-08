import Link from "next/link";
import { SITE_LOCALES, SITE_LOCALE_LABELS, localePath, type SiteLocale } from "@/lib/i18n/site";
import { cn } from "@/lib/utils";

/** Selector de idioma: enlaces a la misma página en ca / es / en (sin JS). */
export function LanguageSwitcher({
  lang,
  path = "/",
  label,
  query = "",
  className,
  hrefFor,
}: {
  lang: SiteLocale;
  path?: string;
  label: string;
  /** Query string a conservar (p. ej. "?local=can-puig"). */
  query?: string;
  className?: string;
  /** Construye el enlace de cada idioma (por defecto, ruta con prefijo). */
  hrefFor?: (lang: SiteLocale) => string;
}) {
  return (
    <nav aria-label={label} className={cn("flex items-center", className)}>
      <ul className="flex items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--surface)] p-0.5 text-xs font-semibold">
        {SITE_LOCALES.map((l) => {
          const active = l === lang;
          return (
            <li key={l}>
              <Link
                href={hrefFor ? hrefFor(l) : `${localePath(l, path)}${query}`}
                hrefLang={SITE_LOCALE_LABELS[l].hreflang}
                lang={SITE_LOCALE_LABELS[l].hreflang}
                aria-current={active ? "page" : undefined}
                title={SITE_LOCALE_LABELS[l].name}
                className={cn(
                  "inline-flex h-8 min-w-9 items-center justify-center rounded-full px-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                  active
                    ? "bg-[var(--ink)] text-white"
                    : "text-[var(--muted)] hover:bg-[var(--bg-2)] hover:text-[var(--ink)]",
                )}
              >
                <span className="sr-only">{SITE_LOCALE_LABELS[l].name}</span>
                <span aria-hidden>{SITE_LOCALE_LABELS[l].short}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
