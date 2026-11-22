import type { DailyPoint, KpiComparison, KpiKey } from "./metrics";
import { KPI_META } from "./metrics";
import type { AnalyticsRange } from "./range";

/** Escapa un valor para CSV (RFC 4180) y neutraliza fórmulas de hoja de cálculo. */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let s = typeof value === "number" ? formatNumber(value) : value;
  if (/^[=+\-@\t\r]/.test(s) && typeof value !== "number") s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function formatNumber(n: number): string {
  // Coma decimal: con separador ";" es lo que espera Excel en español.
  const fixed = Number.isInteger(n) ? String(n) : n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  return fixed.replace(".", ",");
}

export function toCsv(rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  // Separador ";" y BOM: Excel en español lo abre bien sin asistente.
  return "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}

/**
 * CSV de la analítica: un bloque de KPIs (actual vs anterior) y la serie
 * diaria del periodo con la del periodo anterior alineada por posición.
 */
export function analyticsCsv(params: {
  venueName: string;
  range: AnalyticsRange;
  kpis: Record<KpiKey, KpiComparison>;
  daily: readonly DailyPoint[];
  previousDaily: readonly DailyPoint[];
}): string {
  const { range } = params;
  const rows: (string | number | null)[][] = [
    ["Local", params.venueName],
    ["Periodo", range.from, range.to],
    ["Periodo anterior", range.previous.from, range.previous.to],
    [],
    ["KPI", "Actual", "Anterior", "Variación", "Tipo de variación"],
  ];
  for (const key of Object.keys(KPI_META) as KpiKey[]) {
    const k = params.kpis[key];
    const scale = KPI_META[key].kind === "money" ? 1 / 100 : 1;
    rows.push([
      KPI_META[key].label + (KPI_META[key].kind === "money" ? " (€)" : ""),
      k.value === null ? null : k.value * scale,
      k.previous === null ? null : k.previous * scale,
      k.delta,
      k.deltaKind === "points" ? "puntos (fracción)" : "relativa",
    ]);
  }
  rows.push([]);
  rows.push([
    "Fecha",
    "Reservas",
    "Cubiertos",
    "No-shows",
    "Cancelaciones",
    "Fecha anterior",
    "Reservas (anterior)",
    "Cubiertos (anterior)",
  ]);
  params.daily.forEach((d, i) => {
    const p = params.previousDaily[i];
    rows.push([
      d.date,
      d.reservations,
      d.covers,
      d.noShows,
      d.cancellations,
      p?.date ?? null,
      p?.reservations ?? null,
      p?.covers ?? null,
    ]);
  });
  return toCsv(rows);
}
