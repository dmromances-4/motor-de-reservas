"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import type { HelpSearchEntry } from "@/content/help";

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Buscador del centro de ayuda, todo en el navegador: filtra el índice ligero
 * que llega del servidor. Sin búsqueda, muestra las categorías (children).
 */
export function HelpSearch({
  entries,
  label,
  placeholder,
  emptyText,
  clearLabel,
  resultsText,
  children,
}: {
  entries: HelpSearchEntry[];
  label: string;
  placeholder: string;
  emptyText: React.ReactNode;
  clearLabel: string;
  /** Plantilla del contador, con {n} (las funciones no cruzan al cliente). */
  resultsText: { one: string; many: string };
  children: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const inputId = useId();
  const words = useMemo(() => normalize(query).split(/\s+/).filter((w) => w.length > 1), [query]);

  const results = useMemo(() => {
    if (words.length === 0) return [];
    return entries
      .filter((e) => words.every((w) => e.haystack.includes(w)))
      .map((e) => {
        const title = normalize(e.title);
        const score = words.reduce((n, w) => n + (title.includes(w) ? 2 : 0) + (normalize(e.description).includes(w) ? 1 : 0), 0);
        return { e, score };
      })
      .sort((a, b) => b.score - a.score)
      .map((r) => r.e);
  }, [entries, words]);

  const searching = words.length > 0;

  return (
    <>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mx-auto mt-8 max-w-xl">
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]" />
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            className="shadow-soft block h-14 w-full rounded-full border border-[var(--line-strong)] bg-[var(--surface)] pl-12 pr-12 text-base text-[var(--ink)] placeholder:text-[var(--muted-2)] focus:border-[var(--teal-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--teal)]/40 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={clearLabel}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-[var(--muted)] hover:bg-[var(--bg-2)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
            >
              <X aria-hidden className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      <div aria-live="polite" className="sr-only">
        {searching ? (results.length === 1 ? resultsText.one : resultsText.many.replace("{n}", String(results.length))) : ""}
      </div>

      {searching ? (
        <section className="mx-auto mt-10 max-w-3xl">
          {results.length === 0 ? (
            <p className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center text-[var(--muted)]">{emptyText}</p>
          ) : (
            <ul className="space-y-3">
              {results.map((r) => (
                <li key={r.id}>
                  <Link
                    href={r.href}
                    className="shadow-soft group flex items-start gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--teal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--indigo)]">{r.category}</span>
                      <span className="font-display mt-1 block text-lg font-semibold text-[var(--ink)]">{r.title}</span>
                      <span className="mt-1 block text-sm text-[var(--muted)]">{r.description}</span>
                    </span>
                    <ArrowRight aria-hidden className="mt-1 h-5 w-5 shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--teal-deep)]" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        children
      )}
    </>
  );
}
