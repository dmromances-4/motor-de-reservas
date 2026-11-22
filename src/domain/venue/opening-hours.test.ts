import { describe, expect, it } from "vitest";
import {
  minutesToTime,
  periodsToDayIntervals,
  proposeServicesFromPeriods,
  splitInterval,
  timeToMinutes,
  validateServiceProposals,
} from "./opening-hours";

describe("periodsToDayIntervals", () => {
  it("ignora entradas inválidas", () => {
    expect(periodsToDayIntervals(undefined)).toEqual([]);
    expect(periodsToDayIntervals([{ open: { day: 9, hour: 10 } }, {}])).toEqual([]);
  });

  it("recorta cierres de madrugada al final del día", () => {
    expect(
      periodsToDayIntervals([
        { open: { day: 5, hour: 21, minute: 0 }, close: { day: 6, hour: 2, minute: 0 } },
      ]),
    ).toEqual([{ day: 5, start: 21 * 60, end: 23 * 60 + 59 }]);
  });

  it("trata el periodo sin cierre que empieza el domingo a las 0:00 como 24 h", () => {
    expect(periodsToDayIntervals([{ open: { day: 0, hour: 0, minute: 0 } }])).toHaveLength(7);
  });
});

describe("splitInterval", () => {
  it("divide cuando ambos lados tienen al menos una hora", () => {
    expect(splitInterval(12 * 60, 23 * 60)).toEqual({
      lunch: [720, 1020],
      dinner: [1020, 1380],
    });
  });
  it("asigna entero al lado mayoritario", () => {
    expect(splitInterval(16 * 60 + 30, 22 * 60)).toEqual({ dinner: [990, 1320] });
    expect(splitInterval(9 * 60, 17 * 60 + 30)).toEqual({ lunch: [540, 1050] });
  });
});

describe("proposeServicesFromPeriods", () => {
  it("fusiona dos tramos de mediodía del mismo día", () => {
    const proposal = proposeServicesFromPeriods([
      { open: { day: 1, hour: 12 }, close: { day: 1, hour: 14 } },
      { open: { day: 1, hour: 14, minute: 30 }, close: { day: 1, hour: 16 } },
    ]);
    expect(proposal).toEqual([
      { name: "Comida", durationMinutes: 90, days: [{ dayOfWeek: 1, openTime: "12:00", closeTime: "16:00" }] },
    ]);
  });

  it("descarta tramos demasiado cortos para una reserva", () => {
    expect(
      proposeServicesFromPeriods([{ open: { day: 1, hour: 22 }, close: { day: 1, hour: 22, minute: 30 } }]),
    ).toBeNull();
  });
});

describe("utilidades de hora", () => {
  it("convierte en ambos sentidos", () => {
    expect(minutesToTime(0)).toBe("00:00");
    expect(minutesToTime(1440)).toBe("23:59");
    expect(timeToMinutes("09:05")).toBe(545);
    expect(timeToMinutes("24:00")).toBeNull();
    expect(timeToMinutes("abc")).toBeNull();
  });
});

describe("validateServiceProposals", () => {
  it("detecta errores típicos de edición", () => {
    const issues = validateServiceProposals([
      {
        name: " ",
        durationMinutes: 5,
        days: [
          { dayOfWeek: 1, openTime: "20:00", closeTime: "19:00" },
          { dayOfWeek: 1, openTime: "13:00", closeTime: "16:00" },
        ],
      },
    ]);
    expect(issues.map((i) => i.message)).toEqual([
      "El turno necesita un nombre.",
      "La duración debe estar entre 15 y 600 minutos.",
      "La hora de cierre debe ser posterior a la de apertura.",
      "Día repetido o no válido.",
    ]);
    expect(validateServiceProposals([])).toHaveLength(1);
  });
});
