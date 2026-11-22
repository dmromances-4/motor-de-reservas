"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Gráficas SVG propias (sin librerías): anchura medida con ResizeObserver para
 * que el texto no se encoja en móvil, tooltip al pasar el ratón o al enfocar
 * con teclado, y siempre una tabla equivalente (`<details>`) para lectores de
 * pantalla y para quien no distinga colores. Colores: tokens `--viz-*`.
 */

function useWidth<T extends HTMLElement>(fallback = 640) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: React.ReactNode }) {
  const left = Math.min(Math.max(8, x - 80), width - 168);
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute z-10 w-40 rounded-lg border px-2.5 py-2 text-xs shadow-lg"
      style={{
        left,
        top: Math.max(0, y - 8),
        transform: "translateY(-100%)",
        backgroundColor: "var(--viz-surface)",
        borderColor: "var(--viz-axis)",
        color: "var(--viz-text)",
      }}
    >
      {children}
    </div>
  );
}

export function DataTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-xs font-semibold text-[var(--teal-deep)]">Ver como tabla</summary>
      <div className="mt-2 max-h-72 overflow-auto">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col" className="sticky top-0 bg-[var(--surface)] px-2 py-1.5 font-semibold text-[var(--muted)]">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-[var(--line)]">
                {r.map((v, j) => (
                  <td key={j} className={`px-2 py-1.5 ${j > 0 ? "tabular-nums" : ""}`}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--viz-text-2)]">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <svg width="18" height="8" aria-hidden>
            <line x1="1" y1="4" x2="17" y2="4" stroke={i.color} strokeWidth="2.5" strokeDasharray={i.dashed ? "4 3" : undefined} strokeLinecap="round" />
          </svg>
          {i.label}
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Línea: cubiertos por día (actual vs periodo anterior)
// ---------------------------------------------------------------------------

export type LinePoint = { label: string; value: number; previous?: number; previousLabel?: string };

export function LineChart({ points, unit, ariaLabel }: { points: LinePoint[]; unit: string; ariaLabel: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 220;
  const pad = { l: 36, r: 12, t: 12, b: 26 };
  const w = width - pad.l - pad.r;
  const h = height - pad.t - pad.b;
  const max = niceMax(Math.max(1, ...points.map((p) => Math.max(p.value, p.previous ?? 0))));
  const n = points.length;
  const x = (i: number) => pad.l + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number) => pad.t + h - (v / max) * h;
  const path = (key: "value" | "previous") =>
    points
      .map((p, i) => {
        const v = key === "value" ? p.value : p.previous;
        return v === undefined ? null : `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      })
      .filter(Boolean)
      .join(" ");
  const ticks = [0, 0.5, 1].map((f) => f * max);
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 64))));
  const hasPrev = points.some((p) => p.previous !== undefined);

  const onMove = (clientX: number, rect: DOMRect) => {
    const rel = clientX - rect.left - pad.l;
    const i = Math.round((rel / Math.max(1, w)) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  return (
    <div ref={ref} className="relative">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        className="block outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
        onMouseMove={(e) => onMove(e.clientX, e.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
          if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? n) - 1));
          if (e.key === "Escape") setHover(null);
        }}
        onBlur={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={pad.l + w} y1={y(t)} y2={y(t)} stroke="var(--viz-grid)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--viz-text-2)">
              {Math.round(t)}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          (i % labelEvery === 0 && (n - 1 - i >= labelEvery * 0.75 || i === 0)) || i === n - 1 ? (
            <text key={i} x={x(i)} y={height - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize={11} fill="var(--viz-text-2)">
              {p.label}
            </text>
          ) : null,
        )}
        {hasPrev && <path d={path("previous")} fill="none" stroke="var(--viz-prev)" strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" />}
        <path d={`${path("value")} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="var(--viz-s1)" opacity={0.08} />
        <path d={path("value")} fill="none" stroke="var(--viz-s1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + h} stroke="var(--viz-axis)" strokeWidth={1} />
            <circle cx={x(hover)} cy={y(points[hover].value)} r={4.5} fill="var(--viz-s1)" stroke="var(--viz-surface)" strokeWidth={2} />
            {points[hover].previous !== undefined && (
              <circle cx={x(hover)} cy={y(points[hover].previous!)} r={4} fill="var(--viz-prev)" stroke="var(--viz-surface)" strokeWidth={2} />
            )}
          </g>
        )}
      </svg>
      {hover !== null && (
        <Tooltip x={x(hover)} y={y(Math.max(points[hover].value, points[hover].previous ?? 0))} width={width}>
          <p className="font-semibold">{points[hover].label}</p>
          <p>
            {points[hover].value} {unit}
          </p>
          {points[hover].previous !== undefined && (
            <p style={{ color: "var(--viz-text-2)" }}>
              Antes ({points[hover].previousLabel}): {points[hover].previous}
            </p>
          )}
        </Tooltip>
      )}
      <p className="sr-only" aria-live="polite">
        {hover !== null ? `${points[hover].label}: ${points[hover].value} ${unit}` : ""}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Barras verticales (no-shows por día, antelación)
// ---------------------------------------------------------------------------

export type Bar = { label: string; value: number; display: string; detail?: string; shortLabel?: string };

export function BarChart({ bars, ariaLabel, color = "var(--viz-s1)" }: { bars: Bar[]; ariaLabel: string; color?: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 200;
  const pad = { l: 8, r: 8, t: 22, b: 28 };
  const w = width - pad.l - pad.r;
  const h = height - pad.t - pad.b;
  const max = Math.max(...bars.map((b) => b.value), 0) || 1;
  const slot = w / Math.max(1, bars.length);
  const bw = Math.max(8, Math.min(48, slot - 6));
  const id = useId();

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block" aria-describedby={id}>
        <line x1={pad.l} x2={pad.l + w} y1={pad.t + h} y2={pad.t + h} stroke="var(--viz-axis)" />
        {bars.map((b, i) => {
          const bh = (b.value / max) * h;
          const cx = pad.l + slot * i + slot / 2;
          const top = pad.t + h - bh;
          return (
            <g
              key={b.label}
              tabIndex={0}
              className="outline-none"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`${b.label}: ${b.display}${b.detail ? `, ${b.detail}` : ""}`}
            >
              <rect x={cx - slot / 2} y={pad.t} width={slot} height={h} fill="transparent" />
              {bh > 0 && (
                <path
                  d={`M${cx - bw / 2},${pad.t + h} V${top + Math.min(4, bh)} Q${cx - bw / 2},${top} ${cx - bw / 2 + Math.min(4, bw / 2)},${top} H${cx + bw / 2 - Math.min(4, bw / 2)} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + Math.min(4, bh)} V${pad.t + h} Z`}
                  fill={color}
                  opacity={hover === null || hover === i ? 1 : 0.55}
                />
              )}
              <text x={cx} y={top - 6} textAnchor="middle" fontSize={11} fill="var(--viz-text)" fontWeight={600}>
                {b.display}
              </text>
              <text x={cx} y={height - 9} textAnchor="middle" fontSize={11} fill="var(--viz-text-2)">
                {slot < 64 && b.shortLabel ? b.shortLabel : b.label}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && bars[hover].detail && (
        <Tooltip x={pad.l + slot * hover + slot / 2} y={pad.t + h - (bars[hover].value / max) * h - 16} width={width}>
          <p className="font-semibold">{bars[hover].label}</p>
          <p>{bars[hover].detail}</p>
        </Tooltip>
      )}
      <span id={id} className="sr-only">
        {bars.map((b) => `${b.label}: ${b.display}`).join("; ")}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Barras horizontales con nombre (canales)
// ---------------------------------------------------------------------------

export function HBarList({ items }: { items: { label: string; value: number; display: string; color: string; tag: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 truncate text-[var(--viz-text)]">
              {i.label} <span className="text-xs text-[var(--viz-text-2)]">· {i.tag}</span>
            </span>
            <span className="shrink-0 tabular-nums font-semibold text-[var(--viz-text)]">{i.display}</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[var(--viz-grid)]" aria-hidden>
            <div className="h-full rounded-full" style={{ width: `${(i.value / max) * 100}%`, backgroundColor: i.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Barra apilada 100 % (online / teléfono / walk-in) con etiquetas directas. */
export function ShareBar({ parts }: { parts: { label: string; share: number; count: number; color: string }[] }) {
  const visible = parts.filter((p) => p.share > 0);
  return (
    <div>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded-full" aria-hidden>
        {visible.map((p) => (
          <div key={p.label} style={{ width: `${p.share * 100}%`, backgroundColor: p.color }} title={`${p.label}: ${Math.round(p.share * 100)} %`} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--viz-text-2)]">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: p.color }} aria-hidden />
            <span className="text-[var(--viz-text)]">{p.label}</span> {Math.round(p.share * 100)} % ({p.count})
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mapa de calor día × hora
// ---------------------------------------------------------------------------

export type HeatCell = { day: string; hour: number; occupancy: number; avgCovers: number };

const SEQ = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `var(--viz-seq-${i})`);

function seqIndex(v: number, max: number) {
  if (v <= 0) return 0;
  return Math.max(1, Math.min(7, Math.ceil((v / Math.max(max, 0.0001)) * 7)));
}

export function Heatmap({ days, hours, cells, max }: { days: string[]; hours: number[]; cells: HeatCell[]; max: number }) {
  const [hover, setHover] = useState<HeatCell | null>(null);
  const scaleMax = Math.max(max, 0.25);
  const get = (d: string, h: number) => cells.find((c) => c.day === d && c.hour === h)!;
  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <table className="border-separate" style={{ borderSpacing: 2 }} aria-label="Ocupación media por día y hora">
          <thead>
            <tr>
              <th scope="col" className="sr-only">
                Día
              </th>
              {hours.map((h) => (
                <th key={h} scope="col" className="px-0 text-center text-[0.65rem] font-medium text-[var(--viz-text-2)]">
                  {h % 24}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d}>
                <th scope="row" className="pr-1.5 text-left text-xs font-medium capitalize text-[var(--viz-text-2)]">
                  {d}
                </th>
                {hours.map((h) => {
                  const c = get(d, h);
                  const idx = seqIndex(c.occupancy, scaleMax);
                  const pct = Math.round(c.occupancy * 100);
                  return (
                    <td
                      key={h}
                      tabIndex={0}
                      onMouseEnter={() => setHover(c)}
                      onFocus={() => setHover(c)}
                      onMouseLeave={() => setHover(null)}
                      onBlur={() => setHover(null)}
                      aria-label={`${d} a las ${h % 24}:00: ${pct} % de ocupación, ${c.avgCovers.toFixed(1)} comensales de media`}
                      className="h-7 min-w-[1.6rem] rounded-[4px] text-center text-[0.6rem] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
                      style={{
                        backgroundColor: SEQ[idx],
                        color: idx >= 5 ? "#ffffff" : "var(--viz-text)",
                      }}
                    >
                      {pct >= 10 ? pct : ""}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--viz-text-2)]">
        <span className="flex items-center gap-1">
          0 %
          {SEQ.slice(1).map((c) => (
            <span key={c} className="h-3 w-4 rounded-[3px]" style={{ backgroundColor: c }} aria-hidden />
          ))}
          {Math.round(scaleMax * 100)} %
        </span>
        <span aria-live="polite" className="min-h-[1rem] text-[var(--viz-text)]">
          {hover
            ? `${hover.day} ${hover.hour % 24}:00 → ${Math.round(hover.occupancy * 100)} % (${hover.avgCovers.toFixed(1)} comensales de media)`
            : "Cifras: % de ocupación medio. Pasa el ratón o enfoca una celda."}
        </span>
      </div>
    </div>
  );
}
