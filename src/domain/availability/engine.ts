import { addDays, addMinutes, parseISO, startOfDay } from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import { ACTIVE_RESERVATION_STATUSES } from "@/domain/reservations/status";
import type {
  AvailabilityBlock,
  AvailabilityInput,
  AvailabilitySlot,
  ExistingReservation,
  TableCombinationInfo,
  TimeRange,
} from "./types";
import { resolveDurationMinutes } from "./rules";

// Una mesa liberada (RELEASED) o completada deja de ocupar capacidad aunque
// no haya terminado la duración prevista del servicio.
const ACTIVE_STATUSES = new Set<string>(ACTIVE_RESERVATION_STATUSES);

export function parseTimeOnDate(
  dateStr: string,
  timeStr: string,
  timezone: string,
): Date {
  const [hours, minutes] = timeStr.split(":").map(Number);
  const [year, month, day] = dateStr.split("-").map(Number);
  const local = new Date(year, month - 1, day, hours, minutes, 0, 0);
  return fromZonedTime(local, timezone);
}

export function getReservationRange(
  dateTime: Date,
  durationMinutes: number,
  bufferMinutes: number,
): TimeRange {
  return {
    start: dateTime,
    end: addMinutes(dateTime, durationMinutes + bufferMinutes),
  };
}

export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.start < b.end && b.start < a.end;
}

export function getOccupancyAtSlot(
  slotStart: Date,
  slotEnd: Date,
  reservations: ExistingReservation[],
  bufferMinutes: number,
): number {
  let occupancy = 0;
  for (const reservation of reservations) {
    if (!ACTIVE_STATUSES.has(reservation.status)) continue;
    const range = getReservationRange(
      reservation.dateTime,
      reservation.durationMinutes,
      bufferMinutes,
    );
    if (rangesOverlap({ start: slotStart, end: slotEnd }, range)) {
      occupancy += reservation.partySize;
    }
  }
  return occupancy;
}

export function isBlocked(
  slotStart: Date,
  slotEnd: Date,
  blocks: AvailabilityBlock[],
): boolean {
  return blocks.some((block) =>
    rangesOverlap({ start: slotStart, end: slotEnd }, {
      start: block.startTime,
      end: block.endTime,
    }),
  );
}

/** Mesas ocupadas por alguna reserva activa que se solapa con el slot. */
function reservedTablesInRange(
  slotStart: Date,
  slotEnd: Date,
  reservations: ExistingReservation[],
  bufferMinutes: number,
): Set<string> {
  const reserved = new Set<string>();
  for (const reservation of reservations) {
    if (!ACTIVE_STATUSES.has(reservation.status)) continue;
    const range = getReservationRange(
      reservation.dateTime,
      reservation.durationMinutes,
      bufferMinutes,
    );
    if (!rangesOverlap({ start: slotStart, end: slotEnd }, range)) continue;
    reservation.tableIds?.forEach((id) => reserved.add(id));
  }
  return reserved;
}

/**
 * Combinaciones libres para el grupo: todas sus mesas están en `tables`
 * (ya filtradas por canal), sin bloquear y sin reserva solapada. Ordenadas
 * de menor a mayor capacidad para no desperdiciar plazas.
 */
export function listAvailableCombinationsForSlot(
  slotStart: Date,
  slotEnd: Date,
  partySize: number,
  reservations: ExistingReservation[],
  tables: NonNullable<AvailabilityInput["tables"]>,
  combinations: TableCombinationInfo[],
  bufferMinutes: number,
): TableCombinationInfo[] {
  if (combinations.length === 0) return [];
  const reserved = reservedTablesInRange(slotStart, slotEnd, reservations, bufferMinutes);
  const usable = new Map(tables.map((t) => [t.id, t]));
  return combinations
    .filter(
      (c) =>
        c.tableIds.length >= 2 &&
        c.minCapacity <= partySize &&
        c.maxCapacity >= partySize &&
        c.tableIds.every((id) => {
          const table = usable.get(id);
          return table !== undefined && table.status !== "BLOCKED" && !reserved.has(id);
        }),
    )
    .sort((a, b) => a.maxCapacity - b.maxCapacity || a.tableIds.length - b.tableIds.length);
}

export function findAvailableTables(
  slotStart: Date,
  slotEnd: Date,
  partySize: number,
  reservations: ExistingReservation[],
  tables: NonNullable<AvailabilityInput["tables"]>,
  bufferMinutes: number,
  combinations: TableCombinationInfo[] = [],
): string[] | null {
  const available = listAvailableTablesForSlot(
    slotStart,
    slotEnd,
    partySize,
    reservations,
    tables,
    bufferMinutes,
  );
  if (available.length > 0) return [available[0].id];

  // Ninguna mesa sola encaja: probar mesas que se unen para grupos.
  const combo = listAvailableCombinationsForSlot(
    slotStart,
    slotEnd,
    partySize,
    reservations,
    tables,
    combinations,
    bufferMinutes,
  )[0];
  return combo ? [...combo.tableIds] : null;
}

/** All single tables that fit partySize and are free for the slot (for agent optimizer). */
export function listAvailableTablesForSlot(
  slotStart: Date,
  slotEnd: Date,
  partySize: number,
  reservations: ExistingReservation[],
  tables: NonNullable<AvailabilityInput["tables"]>,
  bufferMinutes: number,
): NonNullable<AvailabilityInput["tables"]> {
  const reservedTableIds = reservedTablesInRange(slotStart, slotEnd, reservations, bufferMinutes);
  return tables.filter(
    (table) =>
      table.status !== "BLOCKED" &&
      table.minCapacity <= partySize &&
      table.maxCapacity >= partySize &&
      !reservedTableIds.has(table.id),
  );
}

/** Suma de cubiertos y nº de reservas activas que empiezan en [start, end). */
export function getArrivalsInWindow(
  start: Date,
  end: Date,
  reservations: ExistingReservation[],
): { covers: number; count: number } {
  let covers = 0;
  let count = 0;
  for (const reservation of reservations) {
    if (!ACTIVE_STATUSES.has(reservation.status)) continue;
    if (reservation.dateTime >= start && reservation.dateTime < end) {
      covers += reservation.partySize;
      count += 1;
    }
  }
  return { covers, count };
}

/** Cubiertos activos del servicio en el día (las reservas ya vienen filtradas). */
export function getServiceCovers(reservations: ExistingReservation[]): number {
  return reservations
    .filter((r) => ACTIVE_STATUSES.has(r.status))
    .reduce((sum, r) => sum + r.partySize, 0);
}

/** Fecha local YYYY-MM-DD de un instante en la zona del local. */
export function localDateString(date: Date, timezone: string): string {
  return formatInTimeZone(date, timezone, "yyyy-MM-dd");
}

/**
 * Último día reservable online (incluido) según la antelación máxima.
 */
export function maxBookableDate(now: Date, maxAdvanceDays: number, timezone: string): string {
  return localDateString(addDays(now, maxAdvanceDays), timezone);
}

export function calculateSlots(input: AvailabilityInput): AvailabilitySlot[] {
  const {
    date,
    partySize,
    venue,
    service,
    existingReservations,
    blocks,
    tables,
    isClosed,
    online,
  } = input;

  if (isClosed) return [];
  if (partySize > venue.maxPartySize || partySize < 1) return [];

  if (online) {
    if (online.maxOnlinePartySize !== null && partySize > online.maxOnlinePartySize) {
      return [];
    }
    if (date > maxBookableDate(online.now, online.maxAdvanceDays, venue.timezone)) {
      return [];
    }
    if (date < localDateString(online.now, venue.timezone)) return [];
  }

  const dayOfWeek = toZonedTime(parseISO(`${date}T12:00:00`), venue.timezone).getDay();
  const weekly = service.schedules.find(
    (s) => s.dayOfWeek === dayOfWeek && s.isActive,
  );
  const schedule = input.scheduleOverride ?? weekly;

  if (!schedule) return [];

  const durationMinutes = resolveDurationMinutes(
    input.durationRules,
    partySize,
    service.durationMinutes,
  );
  const interval = service.slotIntervalMinutes || venue.slotIntervalMinutes;

  const openAt = parseTimeOnDate(date, schedule.openTime, venue.timezone);
  let closeAt = parseTimeOnDate(date, schedule.closeTime, venue.timezone);
  // Servicio que cruza medianoche (p. ej. 20:00–01:00).
  if (closeAt <= openAt) closeAt = addDays(closeAt, 1);

  let lastSlotStart = addMinutes(closeAt, -durationMinutes);
  if (schedule.lastBookingTime) {
    let last = parseTimeOnDate(date, schedule.lastBookingTime, venue.timezone);
    if (last < openAt) last = addDays(last, 1);
    // La última hora de reserva manda, pero nunca más allá del cierre.
    lastSlotStart = last < closeAt ? last : closeAt;
  }

  const earliestOnline = online
    ? addMinutes(online.now, online.minAdvanceMinutes)
    : null;

  const serviceCovers = getServiceCovers(existingReservations);
  if (
    online &&
    service.maxCoversPerService != null &&
    serviceCovers + partySize > service.maxCoversPerService
  ) {
    return [];
  }

  const candidateTables =
    online && tables ? tables.filter((t) => t.onlineBookable !== false) : tables;

  const slots: AvailabilitySlot[] = [];
  let cursor = openAt;

  while (cursor <= lastSlotStart) {
    const slotEnd = addMinutes(cursor, durationMinutes);
    const checkEnd = addMinutes(slotEnd, venue.bufferMinutes);
    const next = addMinutes(cursor, interval);

    const tooSoon = earliestOnline !== null && cursor < earliestOnline;
    let paced = false;
    if (online && !tooSoon) {
      const arrivals = getArrivalsInWindow(cursor, next, existingReservations);
      paced =
        (service.maxCoversPerSlot != null &&
          arrivals.covers + partySize > service.maxCoversPerSlot) ||
        (service.maxReservationsPerSlot != null &&
          arrivals.count + 1 > service.maxReservationsPerSlot);
    }

    if (!tooSoon && !paced && !isBlocked(cursor, checkEnd, blocks)) {
      if (venue.capacityMode === "tables" && tables?.length) {
        const tableIds = candidateTables?.length
          ? findAvailableTables(
              cursor,
              checkEnd,
              partySize,
              existingReservations,
              candidateTables,
              venue.bufferMinutes,
              input.combinations,
            )
          : null;
        if (tableIds) {
          slots.push({
            dateTime: cursor.toISOString(),
            serviceId: service.id,
            availableCapacity: partySize,
            tableIds,
            durationMinutes,
          });
        }
      } else {
        const occupancy = getOccupancyAtSlot(
          cursor,
          checkEnd,
          existingReservations,
          venue.bufferMinutes,
        );
        const capacity =
          venue.totalCapacity - (online ? Math.max(0, online.walkInReservedCovers) : 0);
        const remaining = capacity - occupancy;
        if (remaining >= partySize) {
          slots.push({
            dateTime: cursor.toISOString(),
            serviceId: service.id,
            availableCapacity: remaining,
            durationMinutes,
          });
        }
      }
    }

    cursor = next;
  }

  return slots;
}

export function validateSlotAvailable(
  input: AvailabilityInput,
  dateTime: string,
): boolean {
  const slots = calculateSlots(input);
  return slots.some((slot) => slot.dateTime === dateTime);
}

export function getDayBounds(date: string, timezone: string): TimeRange {
  const start = fromZonedTime(startOfDay(parseISO(`${date}T00:00:00`)), timezone);
  const end = addMinutes(start, 24 * 60);
  return { start, end };
}

/**
 * Reservas activas que usan alguna de `tableIds` y se solapan con `range`
 * (ambos rangos incluyen el buffer de limpieza del local). Es la comprobación
 * anti-overbooking por mesa que usan asignar/reasignar mesa y los walk-ins.
 */
export function findTableConflicts<R extends ExistingReservation>(
  tableIds: string[],
  range: TimeRange,
  reservations: R[],
  bufferMinutes: number,
): R[] {
  const wanted = new Set(tableIds);
  return reservations.filter((reservation) => {
    if (!ACTIVE_STATUSES.has(reservation.status)) return false;
    if (!reservation.tableIds?.some((id) => wanted.has(id))) return false;
    const other = getReservationRange(
      reservation.dateTime,
      reservation.durationMinutes,
      bufferMinutes,
    );
    return rangesOverlap(range, other);
  });
}

/**
 * Minutos que se pueden ocupar esas mesas desde `from` sin pisar la siguiente
 * reserva activa (descontando el buffer). `null` = nada más en el día.
 */
export function minutesUntilNextReservation(
  tableIds: string[],
  from: Date,
  reservations: ExistingReservation[],
  bufferMinutes: number,
): number | null {
  const wanted = new Set(tableIds);
  let nextStart: number | null = null;
  for (const reservation of reservations) {
    if (!ACTIVE_STATUSES.has(reservation.status)) continue;
    if (!reservation.tableIds?.some((id) => wanted.has(id))) continue;
    const start = reservation.dateTime.getTime();
    if (start < from.getTime()) continue;
    if (nextStart === null || start < nextStart) nextStart = start;
  }
  if (nextStart === null) return null;
  return Math.floor((nextStart - from.getTime()) / 60_000) - bufferMinutes;
}

export type TableAssignmentError =
  | "NO_TABLES"
  | "INVALID_TABLES"
  | "TABLE_BLOCKED"
  | "CAPACITY_TOO_LOW"
  | "TABLE_CONFLICT";

/**
 * Valida asignar (o reasignar) mesas a una reserva del equipo: las mesas
 * existen en el local, ninguna está bloqueada, caben los comensales (si las
 * mesas forman una combinación, manda su capacidad conjunta) y ninguna otra
 * reserva activa las ocupa en el rango (con buffer). `reservations` no debe
 * incluir la propia reserva.
 */
export function checkTableAssignment<R extends ExistingReservation>(params: {
  requestedIds: string[];
  tables: Array<{ id: string; maxCapacity: number; status: string }>;
  partySize: number;
  range: TimeRange;
  reservations: R[];
  bufferMinutes: number;
  combinations?: TableCombinationInfo[];
}): { ok: true } | { ok: false; error: TableAssignmentError; conflicts?: R[] } {
  const ids = [...new Set(params.requestedIds)];
  if (ids.length === 0) return { ok: false, error: "NO_TABLES" };
  const byId = new Map(params.tables.map((t) => [t.id, t]));
  const selected = ids.map((id) => byId.get(id));
  if (selected.some((t) => t === undefined)) return { ok: false, error: "INVALID_TABLES" };
  const tables = selected as Array<{ id: string; maxCapacity: number; status: string }>;
  if (tables.some((t) => t.status === "BLOCKED")) return { ok: false, error: "TABLE_BLOCKED" };

  const wanted = new Set(ids);
  const combo = params.combinations?.find(
    (c) => c.tableIds.length === wanted.size && c.tableIds.every((id) => wanted.has(id)),
  );
  const capacity = combo ? combo.maxCapacity : tables.reduce((s, t) => s + t.maxCapacity, 0);
  if (capacity < params.partySize) return { ok: false, error: "CAPACITY_TOO_LOW" };

  const conflicts = findTableConflicts(ids, params.range, params.reservations, params.bufferMinutes);
  if (conflicts.length > 0) return { ok: false, error: "TABLE_CONFLICT", conflicts };
  return { ok: true };
}

/** Estancia mínima para sentar a alguien sin reserva antes de la siguiente. */
export const MIN_WALK_IN_MINUTES = 30;

/**
 * Cuánto puede quedarse un walk-in en esas mesas desde `now`. Si hay alguien
 * ya en la mesa (reserva que empezó antes) no se puede; si la siguiente
 * reserva llega antes de la duración normal, la estancia se acorta (nunca
 * por debajo de `minMinutes`).
 */
export function planWalkInStay(params: {
  tableIds: string[];
  now: Date;
  desiredMinutes: number;
  reservations: ExistingReservation[];
  bufferMinutes: number;
  minMinutes?: number;
}):
  | { ok: true; durationMinutes: number; shortened: boolean }
  | { ok: false; error: "TABLE_CONFLICT" | "NOT_ENOUGH_TIME" } {
  const min = params.minMinutes ?? MIN_WALK_IN_MINUTES;
  const range = getReservationRange(params.now, params.desiredMinutes, params.bufferMinutes);
  const conflicts = findTableConflicts(params.tableIds, range, params.reservations, params.bufferMinutes);
  if (conflicts.some((r) => r.dateTime.getTime() <= params.now.getTime())) {
    return { ok: false, error: "TABLE_CONFLICT" };
  }
  if (conflicts.length === 0) {
    return { ok: true, durationMinutes: params.desiredMinutes, shortened: false };
  }
  const available = minutesUntilNextReservation(
    params.tableIds,
    params.now,
    params.reservations,
    params.bufferMinutes,
  );
  if (available === null || available >= params.desiredMinutes) {
    return { ok: true, durationMinutes: params.desiredMinutes, shortened: false };
  }
  if (available < min) return { ok: false, error: "NOT_ENOUGH_TIME" };
  return { ok: true, durationMinutes: available, shortened: true };
}

/** Margen que se da a una mesa sentada que ya pasó su duración prevista. */
export const SEATED_OVERTIME_GRACE_MINUTES = 15;

/**
 * Los clientes sentados no se van por llegar la hora: si una reserva SEATED
 * ya superó su duración, se considera que ocupa la mesa hasta `now` + margen.
 * Así no se asigna ni se sienta a nadie en una mesa con gente todavía.
 */
export function extendSeatedOvertime<R extends ExistingReservation>(
  reservations: R[],
  now: Date,
  graceMinutes = SEATED_OVERTIME_GRACE_MINUTES,
): R[] {
  return reservations.map((r) => {
    if (r.status !== "SEATED") return r;
    const minEnd = now.getTime() + graceMinutes * 60_000;
    const end = r.dateTime.getTime() + r.durationMinutes * 60_000;
    if (end >= minEnd) return r;
    return { ...r, durationMinutes: Math.ceil((minEnd - r.dateTime.getTime()) / 60_000) };
  });
}
