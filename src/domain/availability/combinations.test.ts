import { describe, expect, it } from "vitest";
import {
  calculateSlots,
  findAvailableTables,
  listAvailableCombinationsForSlot,
} from "./engine";
import type { AvailabilityInput, TableInfo } from "./types";

const at = (hhmm: string) => new Date(`2026-06-10T${hhmm}:00+02:00`);

const tables: TableInfo[] = [
  { id: "s1", minCapacity: 2, maxCapacity: 4, status: "FREE" },
  { id: "s2", minCapacity: 2, maxCapacity: 4, status: "FREE" },
  { id: "s3", minCapacity: 2, maxCapacity: 4, status: "FREE" },
  { id: "w1", minCapacity: 2, maxCapacity: 4, status: "FREE", onlineBookable: false },
];

const combos = [
  { id: "big", tableIds: ["s1", "s2", "s3"], minCapacity: 8, maxCapacity: 10 },
  { id: "pair", tableIds: ["s1", "s2"], minCapacity: 5, maxCapacity: 7 },
  { id: "walk", tableIds: ["s3", "w1"], minCapacity: 5, maxCapacity: 7 },
];

describe("combinaciones de mesas", () => {
  it("usa una mesa sola si alguna encaja", () => {
    expect(findAvailableTables(at("20:00"), at("21:30"), 4, [], tables, 0, combos)).toEqual([
      "s1",
    ]);
  });

  it("si ninguna mesa sola encaja, propone la combinación más ajustada", () => {
    expect(findAvailableTables(at("20:00"), at("21:30"), 6, [], tables, 0, combos)).toEqual([
      "s1",
      "s2",
    ]);
  });

  it("descarta combinaciones con alguna mesa ocupada o bloqueada", () => {
    const reservations = [
      {
        dateTime: at("19:30"),
        durationMinutes: 90,
        partySize: 2,
        status: "SEATED",
        tableIds: ["s2"],
      },
    ];
    const free = listAvailableCombinationsForSlot(
      at("20:00"),
      at("21:30"),
      6,
      reservations,
      tables,
      combos,
      0,
    );
    expect(free.map((c) => c.id)).toEqual(["walk"]);

    const blocked = tables.map((t) => (t.id === "s3" ? { ...t, status: "BLOCKED" } : t));
    expect(
      listAvailableCombinationsForSlot(at("20:00"), at("21:30"), 6, [], blocked, combos, 0).map(
        (c) => c.id,
      ),
    ).toEqual(["pair"]);
  });

  it("online no ofrece combinaciones que incluyen mesas solo walk-in", () => {
    const input: AvailabilityInput = {
      date: "2026-06-10",
      partySize: 6,
      venue: {
        timezone: "Europe/Madrid",
        capacityMode: "tables",
        totalCapacity: 16,
        slotIntervalMinutes: 30,
        bufferMinutes: 0,
        maxPartySize: 12,
      },
      service: {
        id: "cena",
        durationMinutes: 90,
        schedules: [
          { dayOfWeek: 3, openTime: "20:00", closeTime: "21:30", isActive: true },
        ],
      },
      existingReservations: [
        {
          dateTime: at("20:00"),
          durationMinutes: 90,
          partySize: 2,
          status: "CONFIRMED",
          tableIds: ["s1"],
        },
      ],
      blocks: [],
      tables,
      combinations: combos,
      online: {
        now: new Date("2026-06-01T10:00:00+02:00"),
        minAdvanceMinutes: 0,
        maxAdvanceDays: 90,
        maxOnlinePartySize: null,
        walkInReservedCovers: 0,
      },
    };
    // s1 ocupada → "pair" y "big" no; "walk" lleva w1 (solo walk-in).
    expect(calculateSlots(input)).toEqual([]);
    // El equipo (sin reglas online) sí puede usar "walk".
    const staff = calculateSlots({ ...input, online: undefined });
    expect(staff[0]?.tableIds).toEqual(["s3", "w1"]);
  });
});
