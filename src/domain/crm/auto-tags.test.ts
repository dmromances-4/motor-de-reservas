import { describe, expect, it } from "vitest";
import {
  DEFAULT_AUTO_TAG_CONFIGS,
  diffAutoAssignments,
  evaluateAutoTag,
  parseAutoTagConfig,
  type AutoTagStats,
} from "./auto-tags";

const now = new Date("2026-11-21T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

const base: AutoTagStats = {
  visits: 0,
  recentVisits: 0,
  noShows: 0,
  totalSpendCents: 0,
  firstVisitAt: null,
  lastVisitAt: null,
  createdAt: daysAgo(400),
  hasUpcoming: false,
};

describe("evaluateAutoTag", () => {
  it("VIP por nº de visitas o por gasto, con explicación", () => {
    const cfg = DEFAULT_AUTO_TAG_CONFIGS.VIP;
    const byVisits = evaluateAutoTag("VIP", cfg, { ...base, visits: 12 }, now);
    expect(byVisits.applies).toBe(true);
    expect(byVisits.reason).toContain("12 visitas (umbral 10)");

    const bySpend = evaluateAutoTag("VIP", cfg, { ...base, visits: 2, totalSpendCents: 80_000 }, now);
    expect(bySpend.applies).toBe(true);
    expect(bySpend.reason).toMatch(/^Gasto acumulado 800,00/);

    expect(evaluateAutoTag("VIP", cfg, { ...base, visits: 3 }, now).applies).toBe(false);
    // Umbral de gasto desactivado (null): solo cuentan las visitas.
    expect(
      evaluateAutoTag("VIP", { ...cfg, minSpendCents: null }, { ...base, totalSpendCents: 10_000_000 }, now)
        .applies,
    ).toBe(false);
  });

  it("Habitual según visitas en la ventana", () => {
    const cfg = DEFAULT_AUTO_TAG_CONFIGS.REGULAR;
    expect(evaluateAutoTag("REGULAR", cfg, { ...base, recentVisits: 3 }, now)).toMatchObject({
      applies: true,
      reason: "3 visitas en los últimos 180 días (mínimo 3)",
    });
    expect(evaluateAutoTag("REGULAR", cfg, { ...base, recentVisits: 2 }, now).applies).toBe(false);
  });

  it("En riesgo: recurrente que no vuelve y sin reserva futura", () => {
    const cfg = DEFAULT_AUTO_TAG_CONFIGS.AT_RISK;
    const s = { ...base, visits: 4, lastVisitAt: daysAgo(120) };
    const v = evaluateAutoTag("AT_RISK", cfg, s, now);
    expect(v.applies).toBe(true);
    expect(v.reason).toContain("120 días; umbral 90");
    expect(evaluateAutoTag("AT_RISK", cfg, { ...s, hasUpcoming: true }, now).applies).toBe(false);
    expect(evaluateAutoTag("AT_RISK", cfg, { ...s, visits: 1 }, now).applies).toBe(false);
    expect(evaluateAutoTag("AT_RISK", cfg, { ...s, lastVisitAt: daysAgo(30) }, now).applies).toBe(false);
  });

  it("Nuevo: primera visita o alta reciente, y deja de serlo al repetir", () => {
    const cfg = DEFAULT_AUTO_TAG_CONFIGS.NEW;
    expect(
      evaluateAutoTag("NEW", cfg, { ...base, visits: 1, firstVisitAt: daysAgo(5) }, now).applies,
    ).toBe(true);
    expect(evaluateAutoTag("NEW", cfg, { ...base, createdAt: daysAgo(2) }, now).reason).toMatch(
      /aún sin visitas/,
    );
    expect(evaluateAutoTag("NEW", cfg, { ...base, visits: 2, firstVisitAt: daysAgo(5) }, now).applies).toBe(
      false,
    );
    expect(evaluateAutoTag("NEW", cfg, { ...base, visits: 1, firstVisitAt: daysAgo(60) }, now).applies).toBe(
      false,
    );
  });

  it("No-show reincidente y reglas desactivadas", () => {
    const cfg = DEFAULT_AUTO_TAG_CONFIGS.NO_SHOW_REPEAT;
    expect(evaluateAutoTag("NO_SHOW_REPEAT", cfg, { ...base, noShows: 2 }, now)).toMatchObject({
      applies: true,
      reason: "2 no-shows (umbral 2)",
    });
    expect(
      evaluateAutoTag("NO_SHOW_REPEAT", { ...cfg, enabled: false }, { ...base, noShows: 9 }, now),
    ).toMatchObject({ applies: false, reason: "Regla desactivada" });
  });
});

describe("parseAutoTagConfig", () => {
  it("usa la configuración por defecto si la guardada no es válida", () => {
    expect(parseAutoTagConfig("REGULAR", null)).toEqual(DEFAULT_AUTO_TAG_CONFIGS.REGULAR);
    expect(parseAutoTagConfig("REGULAR", { enabled: true, minVisits: 1, windowDays: 30 })).toEqual(
      DEFAULT_AUTO_TAG_CONFIGS.REGULAR,
    );
    expect(parseAutoTagConfig("REGULAR", { enabled: false, minVisits: 4, windowDays: 60 })).toEqual({
      enabled: false,
      minVisits: 4,
      windowDays: 60,
    });
  });
});

describe("diffAutoAssignments", () => {
  it("calcula altas, bajas y cambios de motivo", () => {
    const diff = diffAutoAssignments(
      [
        { tagId: "vip", reason: "10 visitas" },
        { tagId: "new", reason: "x" },
      ],
      [
        { tagId: "vip", reason: "11 visitas" },
        { tagId: "regular", reason: "3 visitas" },
      ],
    );
    expect(diff).toEqual({
      add: [{ tagId: "regular", reason: "3 visitas" }],
      remove: ["new"],
      update: [{ tagId: "vip", reason: "11 visitas" }],
    });
  });
});
