import { describe, expect, it } from "vitest";
import { analyticsCsv, csvCell, toCsv } from "./csv";
import { compareKpi, compareKpis, computeKpis, dailySeries } from "./metrics";
import { formatDelta, formatHours, formatKpiValue } from "./format";
import { parseAnalyticsRange } from "./range";

describe("csv", () => {
  it("escapa comillas, separador y saltos", () => {
    expect(csvCell('Bar "La Rosa"; centro')).toBe('"Bar ""La Rosa""; centro"');
    expect(csvCell(null)).toBe("");
  });
  it("neutraliza fórmulas pero no números negativos", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(-0.25)).toBe("-0,25");
    expect(csvCell(1.5)).toBe("1,5");
  });
  it("BOM, ; y CRLF", () => {
    expect(toCsv([["a", 1]])).toBe("﻿a;1\r\n");
  });
  it("informe con KPIs y serie diaria alineada", () => {
    const range = parseAnalyticsRange({ range: "7d" }, new Date("2026-11-22T12:00:00Z"), "Europe/Madrid");
    const k = computeKpis([], 10);
    const csv = analyticsCsv({
      venueName: "La Trattoria",
      range,
      kpis: compareKpis(k, k),
      daily: dailySeries([], ["2026-11-16"]),
      previousDaily: dailySeries([], ["2026-11-09"]),
    });
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("﻿Local;La Trattoria");
    expect(lines).toContain("Depósitos cobrados (€);0;0;0;relativa");
    expect(lines).toContain("2026-11-16;0;0;0;0;2026-11-09;0;0");
  });
});

describe("formato de KPIs", () => {
  it("valores", () => {
    expect(formatKpiValue("occupancyRate", 0.634)).toBe("63 %");
    expect(formatKpiValue("noShowRate", 0.042)).toBe("4,2 %");
    expect(formatKpiValue("depositsCents", 12_500)).toBe("125 €");
    expect(formatKpiValue("avgPartySize", 3.14)).toBe("3,1");
    expect(formatKpiValue("covers", null)).toBe("—");
  });
  it("antelación legible", () => {
    expect(formatHours(0.5)).toBe("30 min");
    expect(formatHours(6)).toBe("6,0 h");
    expect(formatHours(84)).toBe("3,5 días");
  });
  it("variaciones con signo y unidad", () => {
    expect(formatDelta(compareKpi("noShowRate", 0.08, 0.05))).toBe("+3,0 pp");
    expect(formatDelta(compareKpi("covers", 80, 100))).toBe("−20 %");
    expect(formatDelta(compareKpi("covers", 100, 100))).toBe("sin cambios");
    expect(formatDelta(compareKpi("covers", 5, 0))).toBeNull();
  });
});
