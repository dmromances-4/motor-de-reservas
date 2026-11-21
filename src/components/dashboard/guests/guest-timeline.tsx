"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Fingerprint,
  GitMerge,
  Mail,
  Megaphone,
  MessageSquareText,
  ShieldCheck,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import { TIMELINE_KIND_LABELS, type TimelineKind } from "@/domain/crm/timeline";
import { cn } from "@/lib/utils";

export type TimelineEntry = {
  id: string;
  kind: TimelineKind;
  at: string;
  title: string;
  detail?: string;
  href?: string;
  tone?: "default" | "success" | "warning" | "danger";
};

const ICONS: Record<TimelineKind, typeof Mail> = {
  reservation: CalendarDays,
  note: MessageSquareText,
  email: Mail,
  review: Star,
  campaign: Megaphone,
  consent: ShieldCheck,
  merge: GitMerge,
  preferences: SlidersHorizontal,
  gdpr: Fingerprint,
};

const TONE_DOT: Record<NonNullable<TimelineEntry["tone"]>, string> = {
  default: "bg-[var(--bg-2)] text-[var(--muted)]",
  success: "bg-emerald-50 text-emerald-700",
  warning: "bg-amber-50 text-amber-700",
  danger: "bg-red-50 text-red-700",
};

const PAGE = 25;

export function GuestTimeline({
  items,
  timezone,
  nowIso,
}: {
  items: TimelineEntry[];
  timezone: string;
  /** Momento de render en el servidor (para marcar reservas futuras). */
  nowIso: string;
}) {
  const [filter, setFilter] = useState<TimelineKind | "all">("all");
  const [limit, setLimit] = useState(PAGE);
  const counts = useMemo(() => {
    const m = new Map<TimelineKind, number>();
    for (const i of items) m.set(i.kind, (m.get(i.kind) ?? 0) + 1);
    return m;
  }, [items]);
  const visible = items.filter((i) => filter === "all" || i.kind === filter);
  const fmt = new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  });
  const now = new Date(nowIso).getTime();

  if (!items.length) {
    return <p className="text-sm text-[var(--muted)]">Todavía no hay actividad con este cliente.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar actividad">
        {(["all", ...counts.keys()] as const).map((k) => {
          const active = filter === k;
          return (
            <button
              key={k}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFilter(k);
                setLimit(PAGE);
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]",
              )}
            >
              {k === "all" ? `Todo · ${items.length}` : `${TIMELINE_KIND_LABELS[k]} · ${counts.get(k)}`}
            </button>
          );
        })}
      </div>

      <ol className="relative space-y-1 before:absolute before:bottom-2 before:left-[1.05rem] before:top-2 before:w-px before:bg-[var(--line)]">
        {visible.slice(0, limit).map((item) => {
          const Icon = ICONS[item.kind];
          const date = new Date(item.at);
          const future = date.getTime() > now;
          const body = (
            <>
              <span
                className={cn(
                  "relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-[var(--surface)]",
                  TONE_DOT[item.tone ?? "default"],
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-sm font-medium text-[var(--ink)]">
                    {item.title}
                    {future && (
                      <span className="ml-2 rounded-full bg-[var(--indigo-soft)] px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--indigo-deep)]">
                        Próxima
                      </span>
                    )}
                  </span>
                  <time dateTime={item.at} className="text-xs text-[var(--muted-2)]">
                    {fmt.format(date)}
                  </time>
                </span>
                {item.detail && (
                  <span className="mt-0.5 block break-words text-sm text-[var(--muted)]">{item.detail}</span>
                )}
              </span>
            </>
          );
          return (
            <li key={item.id}>
              {item.href ? (
                <Link
                  href={item.href}
                  className="flex gap-3 rounded-xl p-1.5 transition-colors hover:bg-[var(--bg-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex gap-3 p-1.5">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
      {visible.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((l) => l + PAGE)}
          className="text-sm font-medium text-[var(--teal-deep)] hover:underline"
        >
          Ver {Math.min(PAGE, visible.length - limit)} más
        </button>
      )}
    </div>
  );
}
