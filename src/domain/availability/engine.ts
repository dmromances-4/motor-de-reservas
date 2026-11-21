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
