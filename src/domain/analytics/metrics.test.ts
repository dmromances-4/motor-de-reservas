import { describe, expect, it } from "vitest";
import {
  channelBreakdown,
  compareKpi,
  computeKpis,
  dailySeries,
  leadTimeDistribution,
  noShowsByWeekday,
  type FactRow,
} from "./metrics";
import { leadBucketCaseSql, leadBucketOf, channelGroupOf } from "./dimensions";

function row(p: Partial<FactRow>): FactRow {
  return {
    date: "2026-11-16",
    status: "COMPLETED",
    source: "WIDGET",
    isNew: false,
    leadBucket: "d3_7",
    reservations: 1,
    covers: 2,
    leadMinutesSum: 60 * 24 * 4,
    depositCents: 0,
    ...p,
  };
}

describe("computeKpis", () => {
  const rows: FactRow[] = [
    row({ reservations: 6, covers: 18, isNew: true, leadMinutesSum: 6 * 48 * 60 }),
    row({ source: "PHONE", reservations: 2, covers: 4, leadMinutesSum: 2 * 24 * 60 }),
    row({ status: "NO_SHOW", reservations: 1, covers: 4, leadMinutesSum: 24 * 60 }),
    row({ status: "CANCELLED", reservations: 1, covers: 2, isNew: null, leadMinutesSum: 24 * 60 }),
    row({ source: "WALK_IN", reservations: 2, covers: 5, isNew: true, leadMinutesSum: 0, leadBucket: "lt2h" }),
    row({ status: "CONFIRMED", reservations: 1, covers: 2, depositCents: 5000 }),
  ];
  const k = computeKpis(rows, 100);

  it("reservas no canceladas y cubiertos que vienen", () => {
    expect(k.reservations).toBe(12);
    // 18 + 4 + 5 + 2 (el no-show no suma cubiertos)
    expect(k.covers).toBe(29);
    expect(k.cancellations).toBe(1);
    expect(k.noShows).toBe(1);
  });
  it("tasas sin walk-ins y sobre la base correcta", () => {
    // Resueltas sin walk-in: 6 + 2 + 1 (la confirmada aún no se ha resuelto).
    expect(k.noShowRate).toBeCloseTo(1 / 9);
    // Todas sin walk-in, canceladas incluidas: 6+2+1+1+1 = 11.
    expect(k.cancellationRate).toBeCloseTo(1 / 11);
  });
  it("antelación media en horas, sin walk-ins", () => {
    const minutes = 6 * 48 * 60 + 2 * 24 * 60 + 24 * 60 + 24 * 60 + 4 * 24 * 60;
    expect(k.avgLeadHours).toBeCloseTo(minutes / 11 / 60);
  });
  it("grupo medio, ocupación, canales, nuevos y depósitos", () => {
    expect(k.avgPartySize).toBeCloseTo((18 + 4 + 4 + 5 + 2) / 12);
    expect(k.occupancyRate).toBeCloseTo(0.29);
    expect(k.channelCounts).toEqual({ online: 8, phone: 2, walkIn: 2 });
    expect(k.channelShare.online).toBeCloseTo(8 / 12);
    expect(k.newGuests).toBe(6);
    expect(k.returningGuests).toBe(4);
    expect(k.newGuestShare).toBeCloseTo(0.6);
    expect(k.depositsCents).toBe(5000);
  });
  it("sin datos: tasas null, no NaN", () => {
    const empty = computeKpis([], 0);
    expect(empty.noShowRate).toBeNull();
    expect(empty.occupancyRate).toBeNull();
    expect(empty.avgLeadHours).toBeNull();
    expect(empty.channelShare.online).toBe(0);
  });
});

describe("compareKpi", () => {
  it("tasas en puntos y sentido según el KPI", () => {
    const c = compareKpi("noShowRate", 0.08, 0.05);
    expect(c.deltaKind).toBe("points");
    expect(c.delta).toBeCloseTo(0.03);
    expect(c.trend).toBe("up");
    expect(c.sentiment).toBe("bad");
  });
  it("recuentos en variación relativa", () => {
    const c = compareKpi("covers", 110, 100);
    expect(c.delta).toBeCloseTo(0.1);
    expect(c.sentiment).toBe("good");
  });
  it("sin base anterior: delta null salvo 0 → 0", () => {
    expect(compareKpi("covers", 10, 0).delta).toBeNull();
    expect(compareKpi("covers", 0, 0).trend).toBe("flat");
    expect(compareKpi("covers", null, 3).trend).toBeNull();
  });
  it("KPIs sin dirección buena son neutros", () => {
    expect(compareKpi("avgPartySize", 4, 2).sentiment).toBe("neutral");
  });
});

describe("series y distribuciones", () => {
  it("serie diaria rellena los días vacíos", () => {
    const s = dailySeries(
      [row({ date: "2026-11-02", covers: 8 }), row({ date: "2026-11-02", status: "CANCELLED" })],
      ["2026-11-01", "2026-11-02"],
    );
    expect(s).toEqual([
      { date: "2026-11-01", covers: 0, reservations: 0, noShows: 0, cancellations: 0 },
      { date: "2026-11-02", covers: 8, reservations: 1, noShows: 0, cancellations: 1 },
    ]);
  });
  it("no-shows por día de semana empiezan en lunes", () => {
    const w = noShowsByWeekday([
      row({ date: "2026-11-16", status: "NO_SHOW" }),
      row({ date: "2026-11-16", reservations: 3 }),
      row({ date: "2026-11-22", source: "WALK_IN", status: "NO_SHOW" }),
    ]);
    expect(w[0]).toEqual({ dayOfWeek: 1, noShows: 1, resolved: 4, rate: 0.25 });
    expect(w[6]).toEqual({ dayOfWeek: 0, noShows: 0, resolved: 0, rate: null });
  });
  it("antelación por tramos, sin walk-ins", () => {
    const d = leadTimeDistribution([row({ reservations: 3 }), row({ leadBucket: "lt2h" }), row({ source: "WALK_IN", leadBucket: "lt2h" })]);
    expect(d.find((x) => x.key === "d3_7")!.share).toBeCloseTo(0.75);
    expect(d.find((x) => x.key === "lt2h")!.reservations).toBe(1);
    expect(d).toHaveLength(7);
  });
  it("canales ordenados de más a menos y sin canceladas", () => {
    const c = channelBreakdown([
      row({ source: "PHONE", reservations: 2 }),
      row({ source: "WIDGET", reservations: 5 }),
      row({ source: "GOOGLE", status: "CANCELLED", reservations: 9 }),
    ]);
    expect(c.map((x) => x.source)).toEqual(["WIDGET", "PHONE"]);
    expect(c[0]).toMatchObject({ label: "Widget propio", group: "online" });
  });
});

describe("dimensiones", () => {
  it("tramos de antelación", () => {
    expect(leadBucketOf(30)).toBe("lt2h");
    expect(leadBucketOf(60 * 30)).toBe("d1_2");
    expect(leadBucketOf(60 * 24 * 40)).toBe("gt30");
  });
  it("el CASE SQL usa los mismos límites", () => {
    const sql = leadBucketCaseSql("m");
    expect(sql).toContain("WHEN m < 120 THEN 'lt2h'");
    expect(sql.endsWith("ELSE 'gt30' END")).toBe(true);
  });
  it("grupos de canal", () => {
    expect(channelGroupOf("PHONE")).toBe("phone");
    expect(channelGroupOf("WALK_IN")).toBe("walkIn");
    expect(channelGroupOf("THEFORK")).toBe("online");
  });
});
