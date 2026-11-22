import { describe, expect, it } from "vitest";
import { countServiceSessions, occupancyHeatmap, venueSeatCapacity } from "./occupancy";

describe("venueSeatCapacity", () => {
  it("modo mesas: suma de mesas no bloqueadas", () => {
    expect(
      venueSeatCapacity({
        capacityMode: "tables",
        totalCapacity: 50,
        tables: [{ maxCapacity: 4 }, { maxCapacity: 6, status: "BLOCKED" }, { maxCapacity: 2 }],
      }),
    ).toBe(6);
  });
  it("modo simple o sin mesas: capacidad declarada", () => {
    expect(venueSeatCapacity({ capacityMode: "simple", totalCapacity: 40, tables: [{ maxCapacity: 4 }] })).toBe(40);
    expect(venueSeatCapacity({ capacityMode: "tables", totalCapacity: 40, tables: [] })).toBe(40);
  });
});

describe("countServiceSessions", () => {
  const services = [
    { id: "comida", schedules: [1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, isActive: true })) },
    { id: "cena", schedules: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, isActive: d !== 1 })) },
  ];
  // 16 nov 2026 = lunes … 22 nov = domingo
  const week = ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"];
  it("cuenta turnos con horario activo", () => {
    // comida 6 días + cena 6 días (lunes inactiva)
    expect(countServiceSessions(week, services)).toBe(12);
  });
  it("descuenta cierres de día completo y de un servicio", () => {
    expect(countServiceSessions(week, services, new Set(["2026-11-17"]))).toBe(10);
    expect(countServiceSessions(week, services, new Set(), new Set(["2026-11-18|cena"]))).toBe(11);
  });
});

describe("occupancyHeatmap", () => {
  it("reparte comensales por minutos solapados y promedia por días", () => {
    const h = occupancyHeatmap({
      // Dos lunes en el rango; un lunes hubo 10 pax de 21:30 a 23:00.
      rows: [{ dayOfWeek: 1, startMinute: 21 * 60 + 30, durationMinutes: 90, covers: 10 }],
      dates: ["2026-11-16", "2026-11-23"],
      capacity: 20,
    });
    const cell = (hour: number) => h.cells.find((c) => c.dayOfWeek === 1 && c.hour === hour)!;
    // 21 h: 30 min × 10 pax / 60 / 2 lunes = 2,5 pax medios
    expect(cell(21).avgCovers).toBeCloseTo(2.5);
    expect(cell(22).avgCovers).toBeCloseTo(5);
    expect(cell(22).occupancy).toBeCloseTo(0.25);
    expect(h.days[0]).toBe(1);
    expect(h.max).toBeCloseTo(0.25);
    // Días sin fechas en el rango: 0, no NaN.
    expect(h.cells.find((c) => c.dayOfWeek === 3 && c.hour === 22)!.avgCovers).toBe(0);
  });
  it("amplía las horas si hay servicio fuera del rango por defecto", () => {
    const h = occupancyHeatmap({
      rows: [{ dayOfWeek: 6, startMinute: 23 * 60 + 30, durationMinutes: 90, covers: 4 }],
      dates: ["2026-11-21"],
      capacity: 10,
    });
    expect(h.hours.at(-1)).toBe(24);
    expect(h.hours[0]).toBe(13);
  });
});
