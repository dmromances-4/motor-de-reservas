import Link from "next/link";
import { Fragment } from "react";
import { resolveHelpHref } from "@/content/help";
import type { SiteLocale } from "@/lib/i18n/site";

const TOKEN_RE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|`[^`]+`)/g;

const linkCls =
  "font-medium text-[var(--ink)] underline decoration-[var(--teal)] decoration-2 underline-offset-4 hover:decoration-[var(--teal-deep)]";

/**
 * Texto de una guía con su mínimo formato: **negrita**, `código` y
 * [enlaces](guide:id | /dashboard/… | mailto: | https://).
 */
export function HelpText({ text, lang }: { text: string; lang: SiteLocale }) {
  const parts = text.split(TOKEN_RE).filter(Boolean);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i} className="font-semibold text-[var(--ink)]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code key={i} className="break-all rounded bg-[var(--bg-2)] px-1.5 py-0.5 font-mono text-[0.85em] text-[var(--ink)]">
              {part.slice(1, -1)}
            </code>
          );
        }
        const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
        if (link) {
          const [, label, raw] = link;
          const href = resolveHelpHref(lang, raw) ?? "#";
          const inner = <HelpText text={label} lang={lang} />;
          if (href.startsWith("mailto:") || href.startsWith("https://")) {
            return (
              <a key={i} href={href} className={linkCls}>
                {inner}
              </a>
            );
          }
          return (
            <Link key={i} href={href} className={linkCls}>
              {inner}
            </Link>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}
