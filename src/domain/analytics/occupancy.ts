import { dayOfWeekOf, WEEKDAYS_MONDAY_FIRST } from "./range";

/**
 * Ocupación para la analítica: plazas ofertadas en un periodo y mapa de calor
 * día de la semana × hora.
 */

export type CapacityTable = { maxCapacity: number; status?: string };

/**
 * Aforo de un turno. Igual criterio que la cabecera de sala
 * (`reservations/occupancy.ts`): en modo mesas, suma de mesas no bloqueadas;
 * si no, la capacidad declarada del local.
 */
export function venueSeatCapacity(params: {
  capacityMode: string;
  totalCapacity: number;
  tables: readonly CapacityTable[];
}): number {
  const usable = params.tables.filter((t) => t.status !== "BLOCKED");
  if (params.capacityMode === "tables" && usable.length > 0) {
    return usable.reduce((s, t) => s + t.maxCapacity, 0);
  }
  return params.totalCapacity;
}

export type ScheduleLike = { dayOfWeek: number; isActive: boolean };

/**
 * Nº de turnos abiertos en las fechas dadas: por cada día no cerrado, los
 * servicios con horario activo ese día de la semana. `closedDates` = días con
 * cierre total; `closedServiceDates` = claves "yyyy-MM-dd|serviceId" de
 * cierres de un único servicio.
 */
export function countServiceSessions(
  dates: readonly string[],
  services: readonly { id?: string; schedules: readonly ScheduleLike[] }[],
  closedDates: ReadonlySet<string> = new Set(),
  closedServiceDates: ReadonlySet<string> = new Set(),
): number {
  let total = 0;
  for (const date of dates) {
    if (closedDates.has(date)) continue;
    const dow = dayOfWeekOf(date);
    for (const s of services) {
      if (!s.schedules.some((d) => d.dayOfWeek === dow && d.isActive)) continue;
      if (s.id && closedServiceDates.has(`${date}|${s.id}`)) continue;
      total += 1;
    }
  }
  return total;
}

/** Fila de la consulta: comensales que empiezan en un tramo, agrupados. */
export type SlotRow = {
  dayOfWeek: number;
  /** Minuto del día local en que empieza la reserva (0–1439). */
  startMinute: number;
  durationMinutes: number;
  covers: number;
};

export type HeatmapCell = {
  dayOfWeek: number;
  hour: number;
  /** Comensales medios sentados en esa hora (media de los días de ese tipo). */
  avgCovers: number;
  /** avgCovers / aforo (0–1+, puede pasar de 1 si hay sobre-ocupación). */
  occupancy: number;
};

export type Heatmap = {
  hours: number[];
  /** Filas lunes → domingo. */
  days: number[];
  cells: HeatmapCell[];
  max: number;
};

/**
 * Mapa de calor de ocupación. Cada reserva reparte sus comensales por las
 * horas que ocupa, en proporción a los minutos solapados con cada hora; luego
 * se promedia por nº de días de ese tipo en el rango y se divide por el aforo.
 */
export function occupancyHeatmap(params: {
  rows: readonly SlotRow[];
  dates: readonly string[];
  capacity: number;
  /** Horas a mostrar como mínimo (si hay datos fuera se amplía). */
  minHours?: [number, number];
}): Heatmap {
  const dayCount = new Map<number, number>();
  for (const d of params.dates) {
    const dow = dayOfWeekOf(d);
    dayCount.set(dow, (dayCount.get(dow) ?? 0) + 1);
  }

  const paxMinutes = new Map<string, number>();
  let firstHour = 24;
  let lastHour = -1;
  for (const r of params.rows) {
    if (r.covers <= 0 || r.durationMinutes <= 0) continue;
    const start = r.startMinute;
    const end = start + r.durationMinutes;
    for (let h = Math.floor(start / 60); h * 60 < end; h++) {
      const overlap = Math.min(end, (h + 1) * 60) - Math.max(start, h * 60);
      if (overlap <= 0) continue;
      // Pasada la medianoche cuenta como el mismo servicio (hora 24, 25…).
      const key = `${r.dayOfWeek}:${h}`;
      paxMinutes.set(key, (paxMinutes.get(key) ?? 0) + r.covers * overlap);
      firstHour = Math.min(firstHour, h);
      lastHour = Math.max(lastHour, h);
    }
  }

  const [minFrom, minTo] = params.minHours ?? [13, 23];
  const from = Math.min(minFrom, firstHour);
  const to = Math.max(minTo, lastHour);
  const hours: number[] = [];
  for (let h = from; h <= to; h++) hours.push(h);

  const cells: HeatmapCell[] = [];
  let max = 0;
  for (const dow of WEEKDAYS_MONDAY_FIRST) {
    const n = dayCount.get(dow) ?? 0;
    for (const hour of hours) {
      const pm = paxMinutes.get(`${dow}:${hour}`) ?? 0;
      const avgCovers = n > 0 ? pm / 60 / n : 0;
      const occupancy = params.capacity > 0 ? avgCovers / params.capacity : 0;
      max = Math.max(max, occupancy);
      cells.push({ dayOfWeek: dow, hour, avgCovers, occupancy });
    }
  }
  return { hours, days: [...WEEKDAYS_MONDAY_FIRST], cells, max };
}
