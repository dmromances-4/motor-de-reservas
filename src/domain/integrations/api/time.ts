import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/** ISO 8601 con el desfase de la zona horaria del local: 2026-11-21T21:00:00+01:00 */
export function toVenueIso(date: Date, timezone: string): string {
  return formatInTimeZone(date, timezone, "yyyy-MM-dd'T'HH:mm:ssXXX");
}

export function toVenueDate(date: Date, timezone: string): string {
  return formatInTimeZone(date, timezone, "yyyy-MM-dd");
}

const HAS_OFFSET = /(Z|[+-]\d{2}:?\d{2})$/i;
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/;

/**
 * Interpreta una fecha-hora de entrada. Con desfase (`Z`, `+01:00`) es un
 * instante absoluto; sin desfase se entiende en la zona horaria del local.
 * Devuelve el ISO UTC normalizado que usa el motor de disponibilidad, o null.
 */
export function parseApiDateTime(input: string, timezone: string): string | null {
  const value = input.trim();
  let date: Date;
  if (HAS_OFFSET.test(value)) {
    date = new Date(value);
  } else if (LOCAL_DATETIME.test(value)) {
    date = fromZonedTime(value, timezone);
  } else {
    return null;
  }
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}
