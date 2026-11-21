/**
 * Reglas de disponibilidad configurables (v2 config). Funciones puras: el
 * motor (`engine.ts`) las aplica; `fetch-context.ts` traduce la base de datos
 * a estos tipos. Aquí no se calcula ocupación (anti-overbooking vive en el
 * motor y en `reservations/service.ts`).
 */
import type { ReservationSource } from "@/generated/prisma/client";

export type DurationRule = {
  minParty: number;
  /** null = sin tope superior ("5 o más"). */
  maxParty: number | null;
  minutes: number;
};

export const MIN_DURATION_MINUTES = 15;
export const MAX_DURATION_MINUTES = 600;

/** Canal de la petición: online (widget, marketplace, canales) o equipo (panel). */
export type BookingChannel = "online" | "staff";

/** Origen de reserva que crea el equipo desde el panel: sin reglas online. */
const STAFF_SOURCES = new Set<ReservationSource>(["PHONE", "WALK_IN"]);

export function channelForSource(source: ReservationSource | undefined): BookingChannel {
  return source && STAFF_SOURCES.has(source) ? "staff" : "online";
}

/** Lee `Venue.durationRules` (JSON) descartando entradas inválidas. */
export function parseDurationRules(value: unknown): DurationRule[] {
  if (!Array.isArray(value)) return [];
  const rules: DurationRule[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const minParty = Number(r.minParty);
    const minutes = Number(r.minutes);
    const maxParty =
      r.maxParty === null || r.maxParty === undefined || r.maxParty === ""
        ? null
        : Number(r.maxParty);
    if (!Number.isInteger(minParty) || minParty < 1) continue;
    if (!Number.isInteger(minutes) || minutes < MIN_DURATION_MINUTES) continue;
    if (maxParty !== null && (!Number.isInteger(maxParty) || maxParty < minParty)) {
      continue;
    }
    rules.push({ minParty, maxParty, minutes: Math.min(minutes, MAX_DURATION_MINUTES) });
  }
  return rules.sort((a, b) => a.minParty - b.minParty);
}

/** Problemas de una lista de reglas de duración (solapes, huecos). Vacío = válida. */
export function validateDurationRules(rules: DurationRule[]): string[] {
  const errors: string[] = [];
  const sorted = [...rules].sort((a, b) => a.minParty - b.minParty);
  for (let i = 0; i < sorted.length; i++) {
    const rule = sorted[i];
    if (rule.maxParty !== null && rule.maxParty < rule.minParty) {
      errors.push(`El tramo ${rule.minParty}–${rule.maxParty} está al revés.`);
    }
    const next = sorted[i + 1];
    if (!next) continue;
    if (rule.maxParty === null) {
      errors.push(`El tramo "${rule.minParty} o más" debe ser el último.`);
    } else if (next.minParty <= rule.maxParty) {
      errors.push(
        `Los tramos ${rule.minParty}–${rule.maxParty} y ${next.minParty}–${next.maxParty ?? "más"} se solapan.`,
      );
    }
  }
  return errors;
}

/**
 * Duración de la reserva según el tamaño del grupo. Si ninguna regla encaja,
 * se usa la duración del servicio.
 */
export function resolveDurationMinutes(
  rules: DurationRule[] | undefined,
  partySize: number,
  fallbackMinutes: number,
): number {
  const match = rules?.find(
    (r) => partySize >= r.minParty && (r.maxParty === null || partySize <= r.maxParty),
  );
  return match?.minutes ?? fallbackMinutes;
}

export const EXCEPTION_TYPES = ["CLOSED", "HOLIDAY", "SPECIAL_HOURS", "EVENT"] as const;
export type ExceptionType = (typeof EXCEPTION_TYPES)[number];

export type DayException = {
  type: string;
  serviceId: string | null;
  openTime: string | null;
  closeTime: string | null;
  lastBookingTime: string | null;
  closesOnline: boolean;
};

export type ScheduleOverride = {
  openTime: string;
  closeTime: string;
  lastBookingTime?: string | null;
};

export type ResolvedDay = {
  /** Cerrado para todos los canales. */
  closed: boolean;
  /** Cerrado solo para reservas online (evento privado, etc.). */
  closedOnline: boolean;
  /** Horario especial que sustituye al semanal del servicio. */
  override?: ScheduleOverride;
};

/**
 * Combina las excepciones de un día para un servicio. Prioridad: cierre
 * (CLOSED/HOLIDAY) > horario especial (SPECIAL_HOURS o EVENT con horario).
 * Una excepción concreta del servicio gana a una general del día.
 */
export function resolveDayExceptions(
  exceptions: DayException[],
  serviceId: string,
): ResolvedDay {
  const relevant = exceptions.filter((e) => !e.serviceId || e.serviceId === serviceId);
  const result: ResolvedDay = { closed: false, closedOnline: false };

  if (relevant.some((e) => e.type === "CLOSED" || e.type === "HOLIDAY")) {
    result.closed = true;
    return result;
  }

  if (relevant.some((e) => e.type === "EVENT" && e.closesOnline)) {
    result.closedOnline = true;
  }

  const withHours = relevant
    .filter(
      (e) =>
        (e.type === "SPECIAL_HOURS" || e.type === "EVENT") &&
        e.openTime &&
        e.closeTime,
    )
    // Las del servicio concreto van primero.
    .sort((a, b) => Number(Boolean(b.serviceId)) - Number(Boolean(a.serviceId)));

  const chosen = withHours[0];
  if (chosen?.openTime && chosen.closeTime) {
    result.override = {
      openTime: chosen.openTime,
      closeTime: chosen.closeTime,
      lastBookingTime: chosen.lastBookingTime,
    };
  }
  return result;
}

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
