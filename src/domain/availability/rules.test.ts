import { describe, expect, it } from "vitest";
import {
  channelForSource,
  parseDurationRules,
  resolveDayExceptions,
  resolveDurationMinutes,
  validateDurationRules,
  type DayException,
} from "./rules";

const exception = (overrides: Partial<DayException>): DayException => ({
  type: "CLOSED",
  serviceId: null,
  openTime: null,
  closeTime: null,
  lastBookingTime: null,
  closesOnline: false,
  ...overrides,
});

describe("channelForSource", () => {
  it("teléfono y walk-in son del equipo; el resto online", () => {
    expect(channelForSource("PHONE")).toBe("staff");
    expect(channelForSource("WALK_IN")).toBe("staff");
    expect(channelForSource("WIDGET")).toBe("online");
    expect(channelForSource("INSTAGRAM")).toBe("online");
    expect(channelForSource(undefined)).toBe("online");
  });
});

describe("reglas de duración", () => {
  it("parsea y ordena, descartando entradas inválidas", () => {
    expect(
      parseDurationRules([
        { minParty: 5, maxParty: null, minutes: 120 },
        { minParty: 1, maxParty: 2, minutes: 90 },
        { minParty: 0, maxParty: 2, minutes: 90 },
        { minParty: 3, maxParty: 2, minutes: 90 },
        "basura",
      ]),
    ).toEqual([
      { minParty: 1, maxParty: 2, minutes: 90 },
      { minParty: 5, maxParty: null, minutes: 120 },
    ]);
    expect(parseDurationRules(null)).toEqual([]);
  });

  it("detecta solapes y tramos abiertos que no son el último", () => {
    expect(
      validateDurationRules([
        { minParty: 1, maxParty: 3, minutes: 90 },
        { minParty: 3, maxParty: 4, minutes: 105 },
      ]),
    ).toHaveLength(1);
    expect(
      validateDurationRules([
        { minParty: 1, maxParty: null, minutes: 90 },
        { minParty: 5, maxParty: 6, minutes: 105 },
      ]),
    ).toHaveLength(1);
    expect(
      validateDurationRules([
        { minParty: 1, maxParty: 2, minutes: 90 },
        { minParty: 3, maxParty: 4, minutes: 105 },
        { minParty: 5, maxParty: null, minutes: 120 },
      ]),
    ).toEqual([]);
  });

  it("resuelve la duración por tamaño con respaldo del servicio", () => {
    const rules = parseDurationRules([
      { minParty: 1, maxParty: 2, minutes: 90 },
      { minParty: 3, maxParty: 4, minutes: 105 },
      { minParty: 5, maxParty: null, minutes: 120 },
    ]);
    expect(resolveDurationMinutes(rules, 2, 60)).toBe(90);
    expect(resolveDurationMinutes(rules, 4, 60)).toBe(105);
    expect(resolveDurationMinutes(rules, 14, 60)).toBe(120);
    expect(resolveDurationMinutes([], 4, 60)).toBe(60);
  });
});

describe("resolveDayExceptions", () => {
  it("un cierre general cierra todos los servicios", () => {
    expect(resolveDayExceptions([exception({ type: "HOLIDAY" })], "cena").closed).toBe(true);
  });

  it("un cierre de otro servicio no afecta", () => {
    const day = resolveDayExceptions([exception({ serviceId: "comida" })], "cena");
    expect(day.closed).toBe(false);
  });

  it("un evento puede cerrar solo las reservas online", () => {
    const day = resolveDayExceptions([exception({ type: "EVENT", closesOnline: true })], "cena");
    expect(day).toMatchObject({ closed: false, closedOnline: true });
  });

  it("el horario especial del servicio gana al general", () => {
    const day = resolveDayExceptions(
      [
        exception({ type: "SPECIAL_HOURS", openTime: "12:00", closeTime: "16:00" }),
        exception({
          type: "SPECIAL_HOURS",
          serviceId: "cena",
          openTime: "19:00",
          closeTime: "22:00",
          lastBookingTime: "21:00",
        }),
      ],
      "cena",
    );
    expect(day.override).toEqual({ openTime: "19:00", closeTime: "22:00", lastBookingTime: "21:00" });
  });

  it("el cierre tiene prioridad sobre el horario especial", () => {
    const day = resolveDayExceptions(
      [
        exception({ type: "SPECIAL_HOURS", openTime: "12:00", closeTime: "16:00" }),
        exception({ type: "CLOSED" }),
      ],
      "cena",
    );
    expect(day.closed).toBe(true);
    expect(day.override).toBeUndefined();
  });
});
