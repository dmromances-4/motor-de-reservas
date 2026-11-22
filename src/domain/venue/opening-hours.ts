/**
 * Horarios de apertura de Google (Places API New, `regularOpeningHours`) →
 * propuesta de servicios/turnos (Comida/Cena) del motor de reservas.
 *
 * Todo es puro y determinista: la UI del asistente muestra la propuesta y el
 * dueño la edita antes de guardarla con `replaceVenueServices`.
 */

/** Punto de un periodo de Google: day 0 = domingo … 6 = sábado. */
export type GooglePeriodPoint = {
  day?: number;
  hour?: number;
  minute?: number;
};

export type GooglePeriod = {
  open?: GooglePeriodPoint;
  close?: GooglePeriodPoint;
};

export type ServiceDayProposal = {
  /** 0 = domingo … 6 = sábado (mismo criterio que ServiceSchedule). */
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
};

export type ServiceProposal = {
  name: string;
  durationMinutes: number;
  days: ServiceDayProposal[];
};

export const LUNCH_DEFAULT_DURATION = 90;
export const DINNER_DEFAULT_DURATION = 120;

/** Límite entre comida y cena (17:00). */
const SPLIT_AT = 17 * 60;
/** Tramo mínimo para que un turno tenga sentido (permite al menos una reserva). */
const MIN_SERVICE_MINUTES = 60;
/** Ventana razonable de reservas: 07:00–23:59. Recorta locales 24 h y cierres de madrugada. */
const DAY_START = 7 * 60;
const DAY_END = 23 * 60 + 59;
const MINUTES_PER_DAY = 24 * 60;

/** Propuesta por defecto (la misma que crea `buildVenueCreateInput`). */
export const DEFAULT_SERVICE_PROPOSALS: ServiceProposal[] = [
  {
    name: "Comida",
    durationMinutes: LUNCH_DEFAULT_DURATION,
    days: [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      dayOfWeek,
      openTime: "13:00",
      closeTime: "16:00",
    })),
  },
  {
    name: "Cena",
    durationMinutes: DINNER_DEFAULT_DURATION,
    days: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      dayOfWeek,
      openTime: "20:00",
      closeTime: "23:30",
    })),
  },
];

export function minutesToTime(total: number): string {
  const clamped = Math.max(0, Math.min(DAY_END, Math.round(total)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function timeToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

type DayInterval = { day: number; start: number; end: number };

const isDay = (d: unknown): d is number =>
  typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6;

const pointMinutes = (p: GooglePeriodPoint) =>
  (p.hour ?? 0) * 60 + (p.minute ?? 0);

/**
 * Convierte los periodos de Google en intervalos por día de apertura.
 * - Un periodo sin `close` es un local abierto 24 h (Google lo indica así).
 * - Un cierre al día siguiente (madrugada) se recorta al final del día.
 */
export function periodsToDayIntervals(periods: unknown): DayInterval[] {
  if (!Array.isArray(periods)) return [];
  const list = periods as GooglePeriod[];

  const alwaysOpen =
    list.length === 1 && list[0]?.open && !list[0].close &&
    (list[0].open.day ?? 0) === 0 && pointMinutes(list[0].open) === 0;
  if (alwaysOpen) {
    return [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      day,
      start: DAY_START,
      end: DAY_END,
    }));
  }

  const intervals: DayInterval[] = [];
  for (const period of list) {
    const open = period?.open;
    if (!open || !isDay(open.day)) continue;
    const start = pointMinutes(open);
    let end: number;
    if (!period.close || !isDay(period.close.day)) {
      end = MINUTES_PER_DAY;
    } else {
      const dayDiff = (period.close.day - open.day + 7) % 7;
      end = dayDiff * MINUTES_PER_DAY + pointMinutes(period.close);
      if (end <= start) end += 7 * MINUTES_PER_DAY; // abre y cierra a la misma hora: 24 h
    }
    const clampedStart = Math.max(start, DAY_START);
    const clampedEnd = Math.min(end, DAY_END);
    if (clampedEnd - clampedStart <= 0) continue;
    intervals.push({ day: open.day, start: clampedStart, end: clampedEnd });
  }
  return intervals;
}

type Split = { lunch?: [number, number]; dinner?: [number, number] };

/**
 * Reparte un intervalo de apertura entre comida y cena. Si cruza las 17:00 y
 * ambos lados tienen al menos una hora se divide; si no, va entero al lado
 * donde cae la mayor parte.
 */
export function splitInterval(start: number, end: number): Split {
  if (end <= SPLIT_AT) return { lunch: [start, end] };
  if (start >= SPLIT_AT) return { dinner: [start, end] };
  const lunchPart = SPLIT_AT - start;
  const dinnerPart = end - SPLIT_AT;
  if (lunchPart >= MIN_SERVICE_MINUTES && dinnerPart >= MIN_SERVICE_MINUTES) {
    return { lunch: [start, SPLIT_AT], dinner: [SPLIT_AT, end] };
  }
  return lunchPart >= dinnerPart
    ? { lunch: [start, end] }
    : { dinner: [start, end] };
}

/**
 * Propuesta de servicios a partir de `regularOpeningHours.periods`.
 * Devuelve null si Google no trae horarios utilizables (la UI usará la
 * propuesta por defecto).
 */
export function proposeServicesFromPeriods(
  periods: unknown,
): ServiceProposal[] | null {
  const intervals = periodsToDayIntervals(periods);
  if (intervals.length === 0) return null;

  const lunch = new Map<number, [number, number]>();
  const dinner = new Map<number, [number, number]>();
  const merge = (map: Map<number, [number, number]>, day: number, r: [number, number]) => {
    const prev = map.get(day);
    map.set(day, prev ? [Math.min(prev[0], r[0]), Math.max(prev[1], r[1])] : r);
  };

  for (const { day, start, end } of intervals) {
    const split = splitInterval(start, end);
    if (split.lunch) merge(lunch, day, split.lunch);
    if (split.dinner) merge(dinner, day, split.dinner);
  }

  const toDays = (map: Map<number, [number, number]>, duration: number) =>
    [...map.entries()]
      // El turno debe admitir al menos una reserva completa.
      .filter(([, [s, e]]) => e - s >= Math.min(duration, MIN_SERVICE_MINUTES))
      .sort(([a], [b]) => a - b)
      .map(([dayOfWeek, [s, e]]) => ({
        dayOfWeek,
        openTime: minutesToTime(s),
        closeTime: minutesToTime(e),
      }));

  const proposals: ServiceProposal[] = [];
  const lunchDays = toDays(lunch, LUNCH_DEFAULT_DURATION);
  const dinnerDays = toDays(dinner, DINNER_DEFAULT_DURATION);
  if (lunchDays.length > 0) {
    proposals.push({ name: "Comida", durationMinutes: LUNCH_DEFAULT_DURATION, days: lunchDays });
  }
  if (dinnerDays.length > 0) {
    proposals.push({ name: "Cena", durationMinutes: DINNER_DEFAULT_DURATION, days: dinnerDays });
  }
  return proposals.length > 0 ? proposals : null;
}

export type ProposalIssue = { service: number; day?: number; message: string };

/** Valida una propuesta editada por el usuario antes de guardarla. */
export function validateServiceProposals(proposals: ServiceProposal[]): ProposalIssue[] {
  const issues: ProposalIssue[] = [];
  if (proposals.length === 0) {
    issues.push({ service: -1, message: "Añade al menos un turno." });
  }
  proposals.forEach((p, i) => {
    if (!p.name.trim()) issues.push({ service: i, message: "El turno necesita un nombre." });
    if (!Number.isInteger(p.durationMinutes) || p.durationMinutes < 15 || p.durationMinutes > 600) {
      issues.push({ service: i, message: "La duración debe estar entre 15 y 600 minutos." });
    }
    const seen = new Set<number>();
    for (const d of p.days) {
      if (!isDay(d.dayOfWeek) || seen.has(d.dayOfWeek)) {
        issues.push({ service: i, day: d.dayOfWeek, message: "Día repetido o no válido." });
        continue;
      }
      seen.add(d.dayOfWeek);
      const s = timeToMinutes(d.openTime);
      const e = timeToMinutes(d.closeTime);
      if (s === null || e === null || e <= s) {
        issues.push({ service: i, day: d.dayOfWeek, message: "La hora de cierre debe ser posterior a la de apertura." });
      }
    }
  });
  return issues;
}

export const DAY_LABELS_ES = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

/** Orden de días para la UI española (lunes primero). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
