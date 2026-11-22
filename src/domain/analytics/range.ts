import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/**
 * Rangos de fechas de la analítica, siempre en días naturales del local
 * (zona horaria del Venue). Las fechas viajan como "yyyy-MM-dd".
 */

export const RANGE_PRESETS = ["7d", "30d", "90d", "month", "custom"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

export const PRESET_LABELS: Record<RangePreset, string> = {
  "7d": "Últimos 7 días",
  "30d": "Últimos 30 días",
  "90d": "Últimos 90 días",
  month: "Este mes",
  custom: "Personalizado",
};

/** Límite duro para que una consulta no recorra años de datos. */
export const MAX_RANGE_DAYS = 366;

export type DateRange = {
  /** Primer día incluido (yyyy-MM-dd, hora local). */
  from: string;
  /** Último día incluido (yyyy-MM-dd, hora local). */
  to: string;
};

export type AnalyticsRange = DateRange & {
  preset: RangePreset;
  days: number;
  previous: DateRange;
  /** Límites UTC [start, end) del periodo y del periodo anterior. */
  bounds: { start: Date; end: Date };
  previousBounds: { start: Date; end: Date };
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toUtcNoon(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

/** Suma días a una fecha "yyyy-MM-dd" (aritmética de calendario, sin zona). */
export function addDaysToDate(date: string, days: number): string {
  const d = toUtcNoon(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Nº de días entre dos fechas, ambas incluidas. */
export function daysBetweenInclusive(from: string, to: string): number {
  return Math.round((toUtcNoon(to).getTime() - toUtcNoon(from).getTime()) / 86_400_000) + 1;
}

export function enumerateDates(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDaysToDate(d, 1)) out.push(d);
  return out;
}

/** 0 = domingo … 6 = sábado (igual que `Date#getDay` y ServiceSchedule). */
export function dayOfWeekOf(date: string): number {
  return toUtcNoon(date).getUTCDay();
}

export function isValidDate(value: string | undefined | null): value is string {
  if (!value || !DATE_RE.test(value)) return false;
  return toUtcNoon(value).toISOString().slice(0, 10) === value;
}

/** Fecha local de hoy en la zona del local. */
export function localToday(now: Date, timezone: string): string {
  return formatInTimeZone(now, timezone, "yyyy-MM-dd");
}

/**
 * Límites UTC [start, end) de un rango de días locales. Usa medianoche local
 * de cada extremo, así un día con cambio de hora dura 23 o 25 h, como debe.
 */
export function localRangeBounds(range: DateRange, timezone: string) {
  return {
    start: fromZonedTime(`${range.from}T00:00:00`, timezone),
    end: fromZonedTime(`${addDaysToDate(range.to, 1)}T00:00:00`, timezone),
  };
}

/** Periodo inmediatamente anterior y de la misma duración. */
export function previousPeriod(range: DateRange): DateRange {
  const days = daysBetweenInclusive(range.from, range.to);
  return {
    from: addDaysToDate(range.from, -days),
    to: addDaysToDate(range.from, -1),
  };
}

function presetRange(preset: Exclude<RangePreset, "custom">, today: string): DateRange {
  switch (preset) {
    case "7d":
      return { from: addDaysToDate(today, -6), to: today };
    case "90d":
      return { from: addDaysToDate(today, -89), to: today };
    case "month":
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case "30d":
    default:
      return { from: addDaysToDate(today, -29), to: today };
  }
}

/**
 * Interpreta los parámetros de la URL (`range`, `from`, `to`). Cualquier valor
 * inválido cae al preset por defecto (30 días) en vez de romper la página.
 */
export function parseAnalyticsRange(
  params: { range?: string | null; from?: string | null; to?: string | null },
  now: Date,
  timezone: string,
): AnalyticsRange {
  const today = localToday(now, timezone);
  let preset: RangePreset = (RANGE_PRESETS as readonly string[]).includes(params.range ?? "")
    ? (params.range as RangePreset)
    : "30d";

  let range: DateRange;
  if (preset === "custom" || (!params.range && (params.from || params.to))) {
    const from = isValidDate(params.from) ? params.from : null;
    const to = isValidDate(params.to) ? params.to : null;
    if (from && to) {
      const [a, b] = from <= to ? [from, to] : [to, from];
      const clampedFrom =
        daysBetweenInclusive(a, b) > MAX_RANGE_DAYS ? addDaysToDate(b, -(MAX_RANGE_DAYS - 1)) : a;
      range = { from: clampedFrom, to: b };
      preset = "custom";
    } else {
      preset = "30d";
      range = presetRange("30d", today);
    }
  } else {
    range = presetRange(preset as Exclude<RangePreset, "custom">, today);
  }

  const previous = previousPeriod(range);
  return {
    ...range,
    preset,
    days: daysBetweenInclusive(range.from, range.to),
    previous,
    bounds: localRangeBounds(range, timezone),
    previousBounds: localRangeBounds(previous, timezone),
  };
}

const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
export const WEEKDAY_SHORT = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
export const WEEKDAY_LONG = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
/** Orden de lectura en España: lunes primero. */
export const WEEKDAYS_MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

/** "3 nov" — etiqueta corta, sin depender de Intl en el servidor. */
export function formatShortDate(date: string): string {
  const [, m, d] = date.split("-");
  return `${Number(d)} ${MONTHS_SHORT[Number(m) - 1]}`;
}

export function formatRangeLabel(range: DateRange): string {
  const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
  const fromLabel = formatShortDate(range.from) + (sameYear ? "" : ` ${range.from.slice(0, 4)}`);
  return `${fromLabel} – ${formatShortDate(range.to)} ${range.to.slice(0, 4)}`;
}
