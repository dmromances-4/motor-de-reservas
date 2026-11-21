import { describe, expect, it } from "vitest";
import { computeGuestStats, statsFromAggregates } from "./guest-stats";

const now = new Date("2026-11-21T12:00:00Z");
const d = (iso: string) => new Date(iso);

describe("computeGuestStats", () => {
  it("calcula visitas, no-shows, cancelaciones, medias y próxima visita", () => {
    const s = computeGuestStats(
      [
        { id: "1", dateTime: d("2026-01-10T20:00:00Z"), status: "COMPLETED", partySize: 2, source: "WIDGET" },
        { id: "2", dateTime: d("2026-03-10T20:00:00Z"), status: "RELEASED", partySize: 4, source: "PHONE" },
        { id: "3", dateTime: d("2026-05-10T20:00:00Z"), status: "NO_SHOW", partySize: 2, source: "WIDGET" },
        { id: "4", dateTime: d("2026-06-10T20:00:00Z"), status: "CANCELLED", partySize: 2, source: "PHONE" },
        { id: "5", dateTime: d("2026-12-24T20:00:00Z"), status: "CONFIRMED", partySize: 6, source: "WIDGET" },
        { id: "6", dateTime: d("2026-12-01T20:00:00Z"), status: "PENDING", partySize: 3, source: "WIDGET" },
      ],
      12_000,
      now,
    );
    expect(s).toMatchObject({
      visits: 2,
      noShows: 1,
      cancellations: 1,
      reservations: 6,
      avgPartySize: 3,
      totalSpendCents: 12_000,
      avgTicketCents: 6_000,
      preferredSource: "WIDGET",
      noShowRate: 33,
    });
    expect(s.firstVisitAt).toEqual(d("2026-01-10T20:00:00Z"));
    expect(s.lastVisitAt).toEqual(d("2026-03-10T20:00:00Z"));
    expect(s.nextReservation?.id).toBe("6");
  });

  it("sin datos de TPV no hay ticket medio; sin reservas todo vacío", () => {
    const s = computeGuestStats([], 0, now);
    expect(s).toMatchObject({
      visits: 0,
      avgPartySize: null,
      avgTicketCents: null,
      nextReservation: null,
      preferredSource: null,
      noShowRate: null,
    });
  });
});

describe("statsFromAggregates", () => {
  it("agrega el groupBy por estado", () => {
    const map = statsFromAggregates([
      { guestId: "a", status: "COMPLETED", _count: { _all: 3 }, _min: { dateTime: d("2026-01-01") }, _max: { dateTime: d("2026-04-01") } },
      { guestId: "a", status: "SEATED", _count: { _all: 1 }, _min: { dateTime: d("2026-11-21") }, _max: { dateTime: d("2026-11-21") } },
      { guestId: "a", status: "NO_SHOW", _count: { _all: 2 }, _min: { dateTime: null }, _max: { dateTime: null } },
      { guestId: "a", status: "CANCELLED", _count: { _all: 1 }, _min: { dateTime: null }, _max: { dateTime: null } },
      { guestId: "b", status: "CONFIRMED", _count: { _all: 1 }, _min: { dateTime: d("2026-12-01") }, _max: { dateTime: d("2026-12-01") } },
    ]);
    expect(map.get("a")).toEqual({
      visits: 4,
      noShows: 2,
      cancellations: 1,
      firstVisitAt: d("2026-01-01"),
      lastVisitAt: d("2026-11-21"),
    });
    expect(map.get("b")).toMatchObject({ visits: 0, lastVisitAt: null });
  });
});
