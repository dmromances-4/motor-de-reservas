import { describe, expect, it } from "vitest";
import { isPlaceholderEmail } from "@/domain/communications/rules";
import { buildSampleGuests, buildSampleReservations, parseSampleDataRef } from "./sample-data";

const schedules = [1, 2, 3, 4, 5, 6, 0].flatMap((dayOfWeek) => [
  { serviceId: "lunch", durationMinutes: 90, dayOfWeek, openTime: "13:00", closeTime: "16:00" },
  { serviceId: "dinner", durationMinutes: 120, dayOfWeek, openTime: "20:00", closeTime: "23:30" },
]);

describe("datos de ejemplo", () => {
  it("los clientes usan @demo.invalid, sin teléfono, y nunca reciben emails", () => {
    const guests = buildSampleGuests();
    expect(guests.length).toBeGreaterThan(4);
    for (const g of guests) {
      expect(g.email).toMatch(/^[a-z.]+@demo\.invalid$/);
      expect(g.phone).toBeNull();
      expect(isPlaceholderEmail(g.email)).toBe(true);
    }
  });

  it("reparte reservas en los turnos: pasadas cerradas, futuras confirmadas o pendientes", () => {
    const now = new Date("2026-11-21T11:00:00Z");
    const res = buildSampleReservations({ now, timeZone: "Europe/Madrid", schedules, guests: buildSampleGuests() });
    expect(res.length).toBeGreaterThan(15);
    for (const r of res) {
      if (r.dateTime < now) expect(["COMPLETED", "NO_SHOW"]).toContain(r.status);
      else expect(["CONFIRMED", "PENDING"]).toContain(r.status);
      expect(r.partySize).toBeGreaterThanOrEqual(1);
      expect(r.partySize).toBeLessThanOrEqual(6);
    }
    // 13:30 en Madrid (UTC+1 en noviembre) = 12:30Z
    expect(res.some((r) => r.dateTime.toISOString().endsWith("12:30:00.000Z"))).toBe(true);
  });

  it("sin turnos no crea nada", () => {
    expect(
      buildSampleReservations({ now: new Date(), timeZone: "Europe/Madrid", schedules: [], guests: buildSampleGuests() }),
    ).toEqual([]);
  });

  it("lee la referencia guardada", () => {
    expect(parseSampleDataRef(null)).toBeNull();
    expect(parseSampleDataRef({ guestIds: [], reservationIds: [] })).toBeNull();
    expect(parseSampleDataRef({ guestIds: ["g"], reservationIds: ["r", 3] })?.reservationIds).toEqual(["r"]);
  });
});

describe("isPlaceholderEmail", () => {
  it("cubre los dominios ficticios y deja pasar los reales", () => {
    expect(isPlaceholderEmail("a@demo.invalid")).toBe(true);
    expect(isPlaceholderEmail("walkin-1@reservas.local")).toBe(true);
    expect(isPlaceholderEmail("x@foo.test")).toBe(true);
    expect(isPlaceholderEmail("dani@gmail.com")).toBe(false);
    expect(isPlaceholderEmail("hola@invalidez.es")).toBe(false);
  });
});
