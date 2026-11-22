/**
 * Histórico de ~90 días de La Trattoria para la analítica: reservas de comida
 * y cena con estacionalidad semanal (viernes y sábado fuertes, lunes flojo),
 * mezcla de canales, antelación realista, cancelaciones, no-shows (más en
 * grupos grandes y reservas lejanas), clientes recurrentes y nuevos, algunos
 * depósitos y las próximas dos semanas ya reservadas.
 *
 * Respeta el resto del seed: no toca el día de hoy (servicio en vivo de
 * seed-floor-plan) ni los clientes del CRM; los clientes nuevos llevan email
 * @demo.invalid para que nunca salga un correo real. Determinista.
 */
import { fromZonedTime } from "date-fns-tz";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client";

type Ctx = { venueId: string; comidaId: string; cenaId: string; timezone: string };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const FIRST = ["Alba", "Bruno", "Carla", "Dani", "Eva", "Fran", "Gemma", "Hugo", "Irene", "Joan", "Laia", "Marc", "Nuria", "Óscar", "Paula", "Quim", "Rosa", "Sergi", "Tere", "Unai", "Vera", "Xavi", "Yolanda", "Zoe", "Aitor", "Berta", "César", "Diana", "Enric", "Fátima"];
const LAST = ["Vidal", "Ferrer", "Soler", "Roca", "Serra", "Pons", "Mas", "Font", "Costa", "Prat", "Gil", "Molina", "Ortega", "Delgado", "Castro", "Ramos", "Rubio", "Marín", "Iglesias", "Nieto"];

const ascii = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function weighted<T>(rand: () => number, items: readonly [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let x = rand() * total;
  for (const [v, w] of items) {
    x -= w;
    if (x <= 0) return v;
  }
  return items[items.length - 1][0];
}

export async function seedAnalytics(prisma: PrismaClient, ctx: Ctx) {
  const rand = rng(90_2026);
  const now = new Date();
  const todayLocal = new Intl.DateTimeFormat("en-CA", { timeZone: ctx.timezone }).format(now);

  // Clientes: los que ya existen + 520 nuevos (@demo.invalid).
  const existing = await prisma.guest.findMany({
    where: { venueId: ctx.venueId, anonymizedAt: null, email: { not: null } },
    select: { id: true },
  });
  const created = await prisma.guest.createManyAndReturn({
    data: Array.from({ length: 520 }, (_, i) => {
      const firstName = FIRST[i % FIRST.length];
      const lastName = `${LAST[(i * 7) % LAST.length]} ${LAST[(i * 3 + 5) % LAST.length]}`;
      return {
        venueId: ctx.venueId,
        firstName,
        lastName,
        email: `${ascii(firstName)}.${ascii(lastName).replace(/\s+/g, ".")}.${i}@demo.invalid`,
        phone: `+346990${String(10000 + i).slice(-5)}`,
        marketingEmail: rand() < 0.4,
        createdAt: new Date(now.getTime() - 100 * 86_400_000),
      };
    }),
    select: { id: true },
  });
  const regulars = existing.map((g) => g.id);
  const pool = created.map((g) => g.id);
  let poolCursor = 0;
  const pickGuest = () => {
    // ~30 % habituales del CRM, ~28 % clientes que se estrenan, el resto repite.
    if (regulars.length && rand() < 0.3) return regulars[Math.floor(rand() * regulars.length)];
    if (poolCursor < pool.length && (poolCursor < 20 || rand() < 0.4)) return pool[poolCursor++];
    return pool[Math.floor(rand() * Math.max(1, poolCursor))] ?? pool[0];
  };

  const addDays = (date: string, n: number) => {
    const d = new Date(`${date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };

  const rows: Prisma.ReservationCreateManyInput[] = [];
  for (let offset = -90; offset <= 14; offset++) {
    if (offset === 0) continue; // hoy: servicio en vivo del seed de sala
    const date = addDays(todayLocal, offset);
    const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
    const future = offset > 0;
    // Tendencia suave al alza (+15 % en el trimestre) y semanas irregulares.
    const trend = 0.85 + (0.15 * (offset + 90)) / 90 + (rand() - 0.5) * 0.15;

    for (const service of ["comida", "cena"] as const) {
      if (service === "comida" && dow === 0) continue; // domingo sin comida
      const base =
        service === "comida"
          ? [0, 6, 8, 9, 10, 12, 14][dow]
          : [9, 6, 8, 10, 13, 19, 21][dow];
      // El futuro aún se está llenando: menos reservas cuanto más lejos.
      const fill = future ? Math.max(0.15, 1 - offset / 16) : 1;
      const count = Math.max(0, Math.round(base * trend * fill + (rand() - 0.5) * 4));

      for (let i = 0; i < count; i++) {
        const minutes =
          service === "comida"
            ? weighted(rand, [[13 * 60, 2], [13 * 60 + 30, 4], [14 * 60, 5], [14 * 60 + 30, 4], [15 * 60, 1]])
            : weighted(rand, [[20 * 60, 2], [20 * 60 + 30, 4], [21 * 60, 6], [21 * 60 + 30, 4], [22 * 60, 2], [22 * 60 + 30, 1]]);
        const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
        const mm = String(minutes % 60).padStart(2, "0");
        const dateTime = fromZonedTime(`${date}T${hh}:${mm}:00`, ctx.timezone);

        const partySize = weighted(rand, [[2, 46], [3, 14], [4, 20], [5, 6], [6, 7], [7, 2], [8, 3], [10, 2]]);
        const source = weighted(rand, [
          ["WIDGET", 42],
          ["PHONE", 24],
          ["WALK_IN", future ? 0 : 11],
          ["GOOGLE", 11],
          ["MARKETPLACE", 6],
          ["INSTAGRAM", 6],
        ] as const);

        // Antelación en horas.
        let leadHours =
          source === "WALK_IN"
            ? 0
            : weighted(rand, [
                [0.5 + rand() * 1.5, 8],
                [2 + rand() * 22, 30],
                [24 + rand() * 48, 24],
                [72 + rand() * 96, 20],
                [168 + rand() * 168, 11],
                [336 + rand() * 384, 6],
                [720 + rand() * 720, 1],
              ]);
        if (partySize >= 8) leadHours = Math.max(leadHours, 120 + rand() * 300);
        let createdAt = new Date(dateTime.getTime() - leadHours * 3_600_000);
        if (createdAt > now) createdAt = new Date(now.getTime() - rand() * 6 * 3_600_000);

        const durationMinutes = partySize >= 5 ? 120 : service === "cena" ? 105 : 90;
        let status: Prisma.ReservationCreateManyInput["status"];
        if (future) {
          status = partySize >= 8 && rand() < 0.5 ? "GROUP_REQUESTED" : rand() < 0.06 ? "CANCELLED" : "CONFIRMED";
        } else if (source === "WALK_IN") {
          status = rand() < 0.5 ? "RELEASED" : "COMPLETED";
        } else {
          const noShowP = 0.035 + (leadHours > 168 ? 0.04 : 0) + (partySize >= 6 ? 0.03 : 0) + (dow === 5 ? 0.02 : 0);
          const x = rand();
          status = x < 0.08 ? "CANCELLED" : x < 0.08 + noShowP ? "NO_SHOW" : rand() < 0.5 ? "RELEASED" : "COMPLETED";
        }

        const deposit = source !== "WALK_IN" && source !== "PHONE" && partySize >= 6 && rand() < 0.7;
        rows.push({
          venueId: ctx.venueId,
          serviceId: service === "comida" ? ctx.comidaId : ctx.cenaId,
          guestId: pickGuest(),
          dateTime,
          partySize,
          durationMinutes,
          status,
          source,
          createdAt,
          depositAmountCents: deposit ? partySize * 1000 : null,
          depositStatus: deposit ? (status === "CANCELLED" ? "REFUNDED" : "PAID") : null,
          reconfirmedAt:
            source !== "WALK_IN" && (!future || rand() < 0.5)
              ? new Date(Math.min(now.getTime(), Math.max(createdAt.getTime(), dateTime.getTime() - 26 * 3_600_000)))
              : null,
        });
      }
    }
  }

  for (let i = 0; i < rows.length; i += 500) {
    await prisma.reservation.createMany({ data: rows.slice(i, i + 500) });
  }
  return { reservations: rows.length, newGuests: created.length };
}
