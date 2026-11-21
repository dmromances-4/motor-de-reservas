import { describe, expect, it } from "vitest";
import {
  checkTableAssignment,
  extendSeatedOvertime,
  findTableConflicts,
  minutesUntilNextReservation,
  planWalkInStay,
} from "./engine";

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

describe("checkTableAssignment", () => {
  const tables = [
    { id: "t1", maxCapacity: 4, status: "FREE" },
    { id: "t2", maxCapacity: 4, status: "FREE" },
    { id: "t3", maxCapacity: 2, status: "BLOCKED" },
  ];
  const base = {
    tables,
    partySize: 4,
    range: { start: at("23:00"), end: at("23:45") },
    reservations,
    bufferMinutes: 15,
  };

  it("acepta mesas libres con capacidad suficiente", () => {
    expect(
      checkTableAssignment({
        ...base,
        requestedIds: ["t1"],
        range: { start: at("18:00"), end: at("19:45") },
      }),
    ).toEqual({ ok: true });
  });

  it("rechaza mesas inexistentes, bloqueadas o sin mesas", () => {
    expect(checkTableAssignment({ ...base, requestedIds: [] })).toMatchObject({ error: "NO_TABLES" });
    expect(checkTableAssignment({ ...base, requestedIds: ["x"] })).toMatchObject({ error: "INVALID_TABLES" });
    expect(checkTableAssignment({ ...base, requestedIds: ["t3"] })).toMatchObject({ error: "TABLE_BLOCKED" });
  });

  it("con una combinación manda su capacidad conjunta", () => {
    const combinations = [{ id: "c", tableIds: ["t2", "t1"], minCapacity: 5, maxCapacity: 7 }];
    const eight = { ...base, partySize: 8, range: { start: at("10:00"), end: at("11:00") } };
    expect(checkTableAssignment({ ...eight, requestedIds: ["t1", "t2"] })).toEqual({ ok: true });
    expect(
      checkTableAssignment({ ...eight, requestedIds: ["t1", "t2"], combinations }),
    ).toMatchObject({ error: "CAPACITY_TOO_LOW" });
  });

  it("detecta conflicto con otra reserva y la devuelve", () => {
    const r = checkTableAssignment({ ...base, requestedIds: ["t2"] });
    expect(r).toMatchObject({ ok: false, error: "TABLE_CONFLICT" });
    expect(r.ok === false && r.conflicts?.map((c) => c.id)).toEqual(["b"]);
  });
});

describe("planWalkInStay", () => {
  it("duración completa si la mesa está libre", () => {
    expect(
      planWalkInStay({ tableIds: ["t3"], now: at("20:00"), desiredMinutes: 90, reservations, bufferMinutes: 15 }),
    ).toEqual({ ok: true, durationMinutes: 90, shortened: false });
  });

  it("no deja sentar donde ya hay alguien", () => {
    expect(
      planWalkInStay({ tableIds: ["t1"], now: at("21:00"), desiredMinutes: 90, reservations, bufferMinutes: 15 }),
    ).toEqual({ ok: false, error: "TABLE_CONFLICT" });
  });

  it("acorta la estancia antes de la siguiente reserva", () => {
    // t2: siguiente activa a las 22:30 → desde 21:30 hay 60 - 15 = 45 min.
    expect(
      planWalkInStay({ tableIds: ["t2"], now: at("21:30"), desiredMinutes: 90, reservations, bufferMinutes: 15 }),
    ).toEqual({ ok: true, durationMinutes: 45, shortened: true });
  });

  it("rechaza si queda menos de la estancia mínima", () => {
    expect(
      planWalkInStay({ tableIds: ["t2"], now: at("22:00"), desiredMinutes: 90, reservations, bufferMinutes: 15 }),
    ).toEqual({ ok: false, error: "NOT_ENOUGH_TIME" });
  });
});

describe("extendSeatedOvertime", () => {
  it("una mesa sentada pasada de tiempo sigue ocupada hasta ahora + margen", () => {
    // "a": sentada 20:00 + 90 min; a las 22:00 sigue allí.
    const extended = extendSeatedOvertime(reservations, at("22:00"));
    expect(extended[0].durationMinutes).toBe(135);
    expect(extended[1]).toBe(reservations[1]);
    expect(
      findTableConflicts(["t1"], { start: at("22:05"), end: at("22:20") }, extended, 0).map((r) => r.id),
    ).toContain("a");
  });
});
