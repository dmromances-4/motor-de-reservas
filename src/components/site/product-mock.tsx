import type { SiteDictionary } from "@/content/site";

/**
 * Maqueta del panel + widget hecha con HTML/SVG (sin capturas ni imágenes de
 * stock). Datos de ejemplo; es decorativa salvo por su descripción accesible.
 */
const ROWS = [
  { time: "13:15", name: "Marta Puig", pax: 4, table: "T4", tag: "reconfirmed" },
  { time: "13:30", name: "Jordi Vidal", pax: 2, table: "S2", tag: "allergy" },
  { time: "14:00", name: "Anna Soler", pax: 6, table: "S5+S6", tag: "deposit" },
  { time: "14:15", name: "Pau Ferrer", pax: 2, table: "T1", tag: "regular" },
] as const;

const TABLES = [
  { x: 18, y: 18, w: 34, h: 34, r: 17, state: "busy" },
  { x: 66, y: 18, w: 34, h: 34, r: 17, state: "busy" },
  { x: 114, y: 18, w: 34, h: 34, r: 17, state: "arriving" },
  { x: 162, y: 18, w: 34, h: 34, r: 17, state: "free" },
  { x: 18, y: 72, w: 56, h: 30, r: 8, state: "busy" },
  { x: 88, y: 72, w: 56, h: 30, r: 8, state: "busy" },
  { x: 158, y: 72, w: 38, h: 30, r: 8, state: "busy" },
] as const;

const FILL: Record<string, string> = { busy: "#5e53e9", arriving: "#3cccbe", free: "#ffffff" };

export function ProductMock({ t }: { t: SiteDictionary["mock"] }) {
  const tagLabel = {
    reconfirmed: t.reconfirmed,
    allergy: t.allergy,
    deposit: t.deposit,
    regular: t.regular,
  } as const;
  const tagCls = {
    reconfirmed: "bg-[var(--teal-soft)] text-[#0f6b62]",
    allergy: "bg-[#fff1d6] text-[#8a5a00]",
    deposit: "bg-[var(--indigo-soft)] text-[var(--indigo-deep)]",
    regular: "bg-[var(--bg-2)] text-[var(--text)]",
  } as const;

  return (
    <figure className="relative mx-auto w-full max-w-xl" role="img" aria-label={t.ariaLabel}>
      <div aria-hidden className="shadow-soft overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)]">
        <div className="brand-gradient flex items-center justify-between px-4 py-3 text-white sm:px-5">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/70">{t.today}</p>
            <p className="font-display truncate text-base font-semibold">{t.panelTitle}</p>
          </div>
          <div className="flex gap-1.5" aria-hidden>
            <span className="h-2 w-2 rounded-full bg-white/40" />
            <span className="h-2 w-2 rounded-full bg-white/40" />
            <span className="h-2 w-2 rounded-full bg-[var(--teal)]" />
          </div>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-[var(--line)] border-b border-[var(--line)] text-center">
          {[
            [t.covers, "86"],
            [t.reservations, "31"],
            [t.noShows, "0"],
          ].map(([k, v]) => (
            <div key={k} className="px-2 py-3">
              <dt className="truncate text-[11px] font-medium text-[var(--muted)]">{k}</dt>
              <dd className="font-display text-xl font-semibold text-[var(--ink)]">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-0 sm:grid-cols-[1.25fr_1fr]">
          <ul className="divide-y divide-[var(--line)]">
            {ROWS.map((r) => (
              <li key={r.time} className="flex items-center gap-3 px-4 py-2.5">
                <span className="font-display w-11 shrink-0 text-sm font-semibold text-[var(--ink)]">{r.time}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--ink)]">
                    {r.name} <span className="font-normal text-[var(--muted)]">· {r.pax}p · {r.table}</span>
                  </p>
                  <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${tagCls[r.tag]}`}>
                    {tagLabel[r.tag]}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden border-l border-[var(--line)] bg-[var(--bg)] p-3 sm:block">
            <div className="mb-2 flex gap-1.5 text-[10px] font-semibold">
              <span className="rounded-full bg-[var(--ink)] px-2 py-0.5 text-white">{t.room}</span>
              <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[var(--muted)]">{t.terrace}</span>
            </div>
            <svg viewBox="0 0 214 120" className="h-auto w-full">
              <rect x="1" y="1" width="212" height="118" rx="12" fill="#ffffff" stroke="#e3e6f2" />
              {TABLES.map((tb, i) => (
                <rect
                  key={i}
                  x={tb.x}
                  y={tb.y}
                  width={tb.w}
                  height={tb.h}
                  rx={tb.r}
                  fill={FILL[tb.state]}
                  stroke={tb.state === "free" ? "#d0d1db" : "none"}
                  strokeDasharray={tb.state === "free" ? "3 3" : undefined}
                />
              ))}
            </svg>
          </div>
        </div>
      </div>

      <div
        aria-hidden
        className="shadow-soft absolute -bottom-8 right-2 hidden w-44 rounded-[1.6rem] border-4 border-[var(--ink)] bg-[var(--surface)] p-3 sm:block md:-right-8"
      >
        <p className="font-display text-sm font-semibold text-[var(--ink)]">{t.widgetTitle}</p>
        <p className="mt-0.5 text-[11px] text-[var(--muted)]">{t.widgetGuests}</p>
        <div className="mt-2 grid grid-cols-3 gap-1">
          {["13:00", "13:15", "13:30", "14:00", "14:15", "14:30"].map((h, i) => (
            <span
              key={h}
              className={`rounded-md py-1 text-center text-[10px] font-semibold ${
                i === 2 ? "bg-[var(--ink)] text-white" : "bg-[var(--bg-2)] text-[var(--ink)]"
              }`}
            >
              {h}
            </span>
          ))}
        </div>
        <span className="mt-2 block rounded-full bg-[var(--teal)] py-1.5 text-center text-[11px] font-semibold text-[var(--ink)]">
          {t.widgetCta}
        </span>
        <p className="mt-1.5 text-center text-[9px] font-medium text-[var(--muted)]">{t.zeroCommission}</p>
      </div>
    </figure>
  );
}
