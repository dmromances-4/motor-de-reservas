/**
 * Datos de ejemplo para explorar el panel ("Rellenar con reservas de prueba").
 * Puro: decide clientes y reservas; el servicio los guarda y apunta sus ids
 * para poder borrarlos. Los emails son siempre @demo.invalid (dominio reservado,
 * RFC 2606) y `isPlaceholderEmail` impide enviarles nada.
 */
import { fromZonedTime } from "date-fns-tz";

export const SAMPLE_EMAIL_DOMAIN = "demo.invalid";
export const SAMPLE_NOTE = "[Ejemplo] Reserva de prueba: bórrala desde Primeros pasos.";

export type SampleGuest = {
  key: string;
  firstName: string;
  lastName: string;
  email: string;
  /** Sin teléfono: así nunca puede salir un SMS o WhatsApp a un número real. */
  phone: null;
  allergies: string | null;
  isVip: boolean;
};

const PEOPLE: Array<[string, string, string | null, boolean]> = [
  ["Lucía", "Martín", null, true],
  ["Javier", "López", "Frutos secos", false],
  ["Marta", "García", null, false],
  ["Pablo", "Sánchez", null, false],
  ["Elena", "Romero", "Gluten", false],
  ["Daniel", "Navarro", null, false],
  ["Carmen", "Torres", null, true],
  ["Álex", "Ruiz", "Lactosa", false],
];

const ascii = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function buildSampleGuests(): SampleGuest[] {
  return PEOPLE.map(([firstName, lastName, allergies, isVip], i) => ({
    key: `g${i}`,
    firstName,
    lastName,
    email: `${ascii(firstName)}.${ascii(lastName)}@${SAMPLE_EMAIL_DOMAIN}`,
    phone: null,
    allergies,
    isVip,
  }));
}

export type SampleServiceDay = {
  serviceId: string;
  durationMinutes: number;
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
};

export type SampleReservation = {
  guestKey: string;
  serviceId: string;
  dateTime: Date;
  partySize: number;
  durationMinutes: number;
  status: "CONFIRMED" | "PENDING" | "COMPLETED" | "NO_SHOW" | "CANCELLED";
  source: "WIDGET" | "PHONE" | "WALK_IN";
};

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

function ymdInTz(date: Date, timeZone: string): { y: number; m: number; d: number; dow: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { y: Number(get("year")), m: Number(get("month")), d: Number(get("day")), dow };
}

/**
 * Reservas repartidas entre 3 días atrás y 6 por delante en los turnos
 * abiertos del local (1–3 por turno). Las pasadas quedan como completadas o
 * no-show; las futuras, confirmadas o pendientes.
 */
export function buildSampleReservations(input: {
  now: Date;
  timeZone: string;
  schedules: SampleServiceDay[];
  guests: SampleGuest[];
  maxPartySize?: number;
}): SampleReservation[] {
  const out: SampleReservation[] = [];
  if (input.schedules.length === 0 || input.guests.length === 0) return out;
  const maxParty = Math.max(1, Math.min(input.maxPartySize ?? 6, 6));
  let counter = 0;
  for (let offset = -3; offset <= 6; offset += 1) {
    const day = ymdInTz(new Date(input.now.getTime() + offset * 86_400_000), input.timeZone);
    const todays = input.schedules.filter((s) => s.dayOfWeek === day.dow);
    for (const s of todays) {
      const open = toMinutes(s.openTime);
      let close = toMinutes(s.closeTime);
      if (close <= open) close += 24 * 60;
      const lastStart = close - s.durationMinutes;
      if (lastStart < open) continue;
      const perService = 1 + (counter % 3);
      for (let k = 0; k < perService; k += 1) {
        const start = Math.min(lastStart, open + 30 + k * 45);
        const rounded = Math.floor(start / 15) * 15;
        const h = Math.floor(rounded / 60) % 24;
        const m = rounded % 60;
        const local = `${day.y}-${String(day.m).padStart(2, "0")}-${String(day.d).padStart(2, "0")}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
        const dateTime = fromZonedTime(local, input.timeZone);
        const past = dateTime.getTime() < input.now.getTime();
        const guest = input.guests[counter % input.guests.length];
        const status: SampleReservation["status"] = past
          ? counter % 7 === 3
            ? "NO_SHOW"
            : "COMPLETED"
          : counter % 5 === 2
            ? "PENDING"
            : "CONFIRMED";
        out.push({
          guestKey: guest.key,
          serviceId: s.serviceId,
          dateTime,
          partySize: Math.min(maxParty, 2 + (counter % 4)),
          durationMinutes: s.durationMinutes,
          status,
          source: (["WIDGET", "PHONE", "WIDGET", "WALK_IN"] as const)[counter % 4],
        });
        counter += 1;
      }
    }
  }
  return out;
}

export type SampleDataRef = { guestIds: string[]; reservationIds: string[]; createdAt: string };

export function parseSampleDataRef(value: unknown): SampleDataRef | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const ids = (x: unknown) => (Array.isArray(x) ? x.filter((i): i is string => typeof i === "string") : []);
  const ref = {
    guestIds: ids(v.guestIds),
    reservationIds: ids(v.reservationIds),
    createdAt: typeof v.createdAt === "string" ? v.createdAt : new Date(0).toISOString(),
  };
  return ref.guestIds.length || ref.reservationIds.length ? ref : null;
}
