import { describe, expect, it } from "vitest";
import { pickServiceForInstant, summarizeFloor } from "./live-state";

const all = (openTime: string, closeTime: string) =>
  [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, openTime, closeTime, isActive: true }));

const comida = { id: "comida", schedules: all("13:00", "16:00") };
const cena = { id: "cena", schedules: all("20:00", "23:30") };
const copas = { id: "copas", schedules: all("22:00", "02:00") };
const min = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

describe("pickServiceForInstant", () => {
  it("elige el turno en curso", () => {
    expect(pickServiceForInstant([comida, cena], 3, min("14:10"))?.id).toBe("comida");
    expect(pickServiceForInstant([comida, cena], 3, min("21:00"))?.id).toBe("cena");
  });

  it("una hora antes de abrir ya cuenta como en curso", () => {
    expect(pickServiceForInstant([comida, cena], 3, min("19:15"))?.id).toBe("cena");
  });

  it("entre turnos, el siguiente; tras el último, el último", () => {
    expect(pickServiceForInstant([comida, cena], 3, min("17:00"))?.id).toBe("cena");
    expect(pickServiceForInstant([comida, cena], 3, min("23:50"))?.id).toBe("cena");
    expect(pickServiceForInstant([comida, cena], 3, min("08:00"))?.id).toBe("comida");
  });

  it("turno que cruza medianoche sigue en curso de madrugada", () => {
    expect(pickServiceForInstant([comida, copas], 4, min("01:00"))?.id).toBe("copas");
  });

  it("respeta días inactivos y sin turnos devuelve null", () => {
    const soloLunes = {
      id: "lunes",
      schedules: [{ dayOfWeek: 1, openTime: "13:00", closeTime: "16:00", isActive: true }],
    };
    expect(pickServiceForInstant([soloLunes], 2, min("14:00"))).toBeNull();
    expect(pickServiceForInstant([], 2, min("14:00"))).toBeNull();
  });
});

describe("summarizeFloor", () => {
  it("cuenta mesas por estado y los cubiertos sentados una sola vez por reserva", () => {
    const seated = { id: "r1", partySize: 7, status: "SEATED" };
    const stats = summarizeFloor([
      { maxCapacity: 4, live: { state: "OCCUPIED", current: seated } },
      { maxCapacity: 4, live: { state: "OCCUPIED", current: { ...seated } } },
      { maxCapacity: 2, live: { state: "RESERVED", current: { id: "r2", partySize: 2, status: "CONFIRMED" } } },
      { maxCapacity: 2, live: { state: "FREE" } },
      { maxCapacity: 6, live: { state: "BLOCKED" } },
    ]);
    expect(stats).toEqual({
      tables: 5,
      free: 1,
      reserved: 1,
      occupied: 2,
      blocked: 1,
      seatedCovers: 7,
      totalSeats: 18,
    });
  });
});
