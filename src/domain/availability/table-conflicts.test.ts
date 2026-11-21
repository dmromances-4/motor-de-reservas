import { describe, expect, it } from "vitest";
import { findTableConflicts, minutesUntilNextReservation } from "./engine";

const at = (hhmm: string) => new Date(`2026-11-21T${hhmm}:00Z`);
const reservations = [
  { id: "a", dateTime: at("20:00"), durationMinutes: 90, partySize: 2, status: "SEATED", tableIds: ["t1"] },
  { id: "b", dateTime: at("22:30"), durationMinutes: 90, partySize: 4, status: "CONFIRMED", tableIds: ["t1", "t2"] },
  { id: "c", dateTime: at("21:00"), durationMinutes: 90, partySize: 2, status: "RELEASED", tableIds: ["t2"] },
];

describe("findTableConflicts", () => {
  it("detecta solapes en la misma mesa contando el buffer", () => {
    // 21:30 + buffer: la de las 20:00 (90 min + 15) acaba 21:45.
    const conflicts = findTableConflicts(
      ["t1"],
      { start: at("21:30"), end: at("22:00") },
      reservations,
      15,
    );
    expect(conflicts.map((r) => r.id)).toEqual(["a"]);
  });

  it("ignora reservas no activas y otras mesas", () => {
    expect(
      findTableConflicts(["t2"], { start: at("21:00"), end: at("22:00") }, reservations, 15),
    ).toEqual([]);
    expect(
      findTableConflicts(["t3"], { start: at("20:00"), end: at("23:00") }, reservations, 15),
    ).toEqual([]);
  });

  it("una combinación choca si choca cualquiera de sus mesas", () => {
    const conflicts = findTableConflicts(
      ["t2", "t9"],
      { start: at("22:00"), end: at("23:00") },
      reservations,
      15,
    );
    expect(conflicts.map((r) => r.id)).toEqual(["b"]);
  });
});

describe("minutesUntilNextReservation", () => {
  it("descuenta el buffer hasta la siguiente reserva activa", () => {
    expect(minutesUntilNextReservation(["t2"], at("21:00"), reservations, 15)).toBe(75);
  });

  it("null si no hay más reservas en esas mesas", () => {
    expect(minutesUntilNextReservation(["t3"], at("21:00"), reservations, 15)).toBeNull();
  });
});
