import { KPI_META, type KpiComparison, type KpiKey } from "./metrics";

/** Formato español sin depender del Intl del servidor para los decimales. */
function es(n: number, decimals: number): string {
  return n.toFixed(decimals).replace(".", ",");
}

export function formatKpiValue(key: KpiKey, value: number | null): string {
  if (value === null) return "—";
  switch (KPI_META[key].kind) {
    case "rate":
      return `${es(value * 100, value * 100 < 10 && value > 0 ? 1 : 0)} %`;
    case "money":
      return `${es(value / 100, 0)} €`;
    case "number":
      if (key === "avgLeadHours") return formatHours(value);
      return es(value, 1);
    default:
      return Math.round(value).toLocaleString("es-ES");
  }
}

/** Antelación: "45 min", "6 h", "3,5 días". */
export function formatHours(hours: number): string {
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${es(hours, hours < 10 ? 1 : 0)} h`;
  return `${es(hours / 24, 1)} días`;
}

/** "+3,2 pp", "−12 %", "=" ; null si no se puede comparar. */
export function formatDelta(k: KpiComparison): string | null {
  if (k.delta === null) return null;
  if (k.trend === "flat") return "sin cambios";
  const sign = k.delta > 0 ? "+" : "−";
  const abs = Math.abs(k.delta) * 100;
  return k.deltaKind === "points" ? `${sign}${es(abs, 1)} pp` : `${sign}${es(abs, abs < 10 ? 1 : 0)} %`;
}
