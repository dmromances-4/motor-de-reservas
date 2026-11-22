import { describe, expect, it } from "vitest";
import {
  addDaysToDate,
  daysBetweenInclusive,
  dayOfWeekOf,
  enumerateDates,
  formatRangeLabel,
  isValidDate,
  localRangeBounds,
  localToday,
  parseAnalyticsRange,
  previousPeriod,
} from "./range";

const TZ = "Europe/Madrid";
// 22 nov 2026, 23:30 en Madrid (22:30 UTC).
const NOW = new Date("2026-11-22T22:30:00Z");

describe("aritmética de fechas", () => {
  it("suma días cruzando meses y años", () => {
    expect(addDaysToDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDate("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("cuenta días incluidos y enumera", () => {
    expect(daysBetweenInclusive("2026-11-01", "2026-11-30")).toBe(30);
    expect(enumerateDates("2026-11-29", "2026-12-02")).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
  });
  it("día de la semana (0 = domingo)", () => {
    expect(dayOfWeekOf("2026-11-22")).toBe(0);
    expect(dayOfWeekOf("2026-11-23")).toBe(1);
  });
  it("valida fechas reales", () => {
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("2026-2-3")).toBe(false);
    expect(isValidDate("2028-02-29")).toBe(true);
  });
});

describe("zona horaria del local", () => {
  it("hoy es el día local, no el UTC", () => {
    expect(localToday(new Date("2026-11-22T23:30:00Z"), TZ)).toBe("2026-11-23");
    expect(localToday(new Date("2026-11-22T23:30:00Z"), "America/New_York")).toBe("2026-11-22");
  });
  it("límites a medianoche local, con días de 23 h en el cambio de hora", () => {
    const b = localRangeBounds({ from: "2026-03-29", to: "2026-03-29" }, TZ);
    expect(b.start.toISOString()).toBe("2026-03-28T23:00:00.000Z");
    expect(b.end.toISOString()).toBe("2026-03-29T22:00:00.000Z");
  });
});

describe("parseAnalyticsRange", () => {
  it("por defecto 30 días hasta hoy y periodo anterior contiguo", () => {
    const r = parseAnalyticsRange({}, NOW, TZ);
    expect(r).toMatchObject({ preset: "30d", from: "2026-10-24", to: "2026-11-22", days: 30 });
    expect(r.previous).toEqual({ from: "2026-09-24", to: "2026-10-23" });
  });
  it("'este mes' empieza el día 1", () => {
    expect(parseAnalyticsRange({ range: "month" }, NOW, TZ)).toMatchObject({ from: "2026-11-01", to: "2026-11-22" });
  });
  it("personalizado: ordena extremos y limita a 366 días", () => {
    const r = parseAnalyticsRange({ range: "custom", from: "2026-11-10", to: "2026-11-01" }, NOW, TZ);
    expect(r).toMatchObject({ preset: "custom", from: "2026-11-01", to: "2026-11-10", days: 10 });
    const big = parseAnalyticsRange({ from: "2020-01-01", to: "2026-11-22" }, NOW, TZ);
    expect(big.days).toBe(366);
    expect(big.preset).toBe("custom");
  });
  it("valores basura caen a 30 días", () => {
    expect(parseAnalyticsRange({ range: "custom", from: "x" }, NOW, TZ).preset).toBe("30d");
    expect(parseAnalyticsRange({ range: "lol" }, NOW, TZ).preset).toBe("30d");
  });
  it("periodo anterior de la misma duración", () => {
    expect(previousPeriod({ from: "2026-11-16", to: "2026-11-22" })).toEqual({ from: "2026-11-09", to: "2026-11-15" });
  });
  it("etiqueta legible", () => {
    expect(formatRangeLabel({ from: "2026-11-01", to: "2026-11-22" })).toBe("1 nov – 22 nov 2026");
    expect(formatRangeLabel({ from: "2025-12-20", to: "2026-01-05" })).toBe("20 dic 2025 – 5 ene 2026");
  });
});
