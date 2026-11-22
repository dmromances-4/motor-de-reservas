"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { breadcrumbsFor } from "@/domain/dashboard/navigation";

/** Migas de pan del panel (se ocultan en el Resumen, que es la raíz). */
export function Breadcrumbs() {
  const pathname = usePathname();
  const crumbs = breadcrumbsFor(pathname);
  if (crumbs.length < 2) return null;
  return (
    <nav aria-label="Migas de pan" className="mb-4 min-w-0">
      <ol className="flex min-w-0 flex-wrap items-center gap-1 text-xs" style={{ color: "var(--muted)" }}>
        {crumbs.map((c, i) => (
          <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1">
            {i > 0 && <ChevronRight className="h-3 w-3 shrink-0" aria-hidden />}
            {c.href ? (
              <Link href={c.href} className="truncate hover:text-[var(--ink)] hover:underline">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate font-medium" style={{ color: "var(--ink)" }}>
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
