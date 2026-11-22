import { describe, expect, it } from "vitest";
import {
  allergyLabel,
  buildTodaySummary,
  findTableConflicts,
  peakConcurrentCovers,
  type TodayReservation,
  type TodayService,
} from "./today";

const TZ = "Europe/Madrid";
const TODAY = "2026-11-23"; // lunes, UTC+1
const at = (hhmm: string) => new Date(`${TODAY}T${hhmm}:00+01:00`);

let seq = 0;
function res(p: Partial<TodayReservation>): TodayReservation {
  seq += 1;
  return {
    id: `r${seq}`,
    serviceId: "cena",
    dateTime: at("21:00"),
    durationMinutes: 90,
    partySize: 2,
    status: "CONFIRMED",
    source: "WIDGET",
    guestName: `Cliente ${seq}`,
    allergies: null,
    isVip: false,
    tableIds: ["t1"],
    tableNames: ["S1"],
    reconfirmedAt: null,
    ...p,
  };
}

const services: TodayService[] = [
  { id: "comida", name: "Comida", sortOrder: 0, openTime: "13:00", closeTime: "16:00" },
  { id: "cena", name: "Cena", sortOrder: 1, openTime: "20:00", closeTime: "23:30" },
];
const tables = [
  { id: "t1", name: "S1", maxCapacity: 4 },
  { id: "t2", name: "S2", maxCapacity: 4 },
];

function summary(reservations: TodayReservation[], now: Date, extra: Partial<Parameters<typeof buildTodaySummary>[0]> = {}) {
  return buildTodaySummary({
    now,
    today: TODAY,
    timezone: TZ,
    services,
    reservations,
    capacityMode: "tables",
    totalCapacity: 50,
    tables,
    reconfirmationEnabled: false,
    ...extra,
  });
}

describe("turnos de hoy", () => {
  it("en curso y próximo según la hora local", () => {
    const s = summary([], at("14:00"));
    expect(s.currentServiceId).toBe("comida");
    expect(s.nextServiceId).toBe("cena");
    expect(s.capacity).toBe(8);
    expect(summary([], at("17:00")).currentServiceId).toBeNull();
  });
  it("el turno sigue en curso mientras quede una mesa", () => {
    const late = res({ serviceId: "comida", dateTime: at("15:30"), status: "SEATED" });
    expect(summary([late], at("16:30")).currentServiceId).toBe("comida");
  });
  it("cubiertos reservados por turno", () => {
    const s = summary([res({ partySize: 3 }), res({ partySize: 2, status: "CANCELLED" })], at("12:00"));
    const cena = s.services.find((x) => x.id === "cena")!;
    expect(cena.occupancy?.reservedPax).toBe(3);
  });
});

describe("llegadas, sala y pendientes", () => {
  it("llegadas en la próxima hora, sentados y tarde", () => {
    const s = summary(
      [
        res({ dateTime: at("20:20") }),
        res({ dateTime: at("21:30") }),
        res({ dateTime: at("19:30"), status: "SEATED", partySize: 4, tableIds: ["t2"] }),
        res({ dateTime: at("19:40"), tableIds: [] }),
      ],
      at("20:00"),
    );
    expect(s.arrivalsNextHour).toHaveLength(1);
    expect(s.inHouse).toEqual({ reservations: 1, covers: 4, tables: 1 });
    expect(s.lateNow.map((r) => r.displayStatus)).toEqual(["LATE"]);
    expect(s.remainingToday.reservations).toBe(3);
  });
});

describe("alertas", () => {
  it("sobre-ocupación por pico simultáneo y mesa duplicada", () => {
    const s = summary(
      [res({ partySize: 6 }), res({ partySize: 4, tableIds: ["t1"] })],
      at("18:00"),
    );
    expect(s.alerts[0].kind).toBe("overbooking");
    expect(s.alerts.some((a) => a.kind === "tableConflict")).toBe(true);
  });
  it("sin mesa y sin reconfirmar (solo si está activo)", () => {
    const r = [res({ tableIds: [], tableNames: [] }), res({ tableIds: ["t2"], reconfirmedAt: at("10:00") })];
    expect(summary(r, at("18:00")).alerts.map((a) => a.kind)).toEqual(["unassigned"]);
    const withReconf = summary(r, at("18:00"), { reconfirmationEnabled: true });
    expect(withReconf.alerts.find((a) => a.kind === "notReconfirmed")?.reservationIds).toEqual([r[0].id]);
  });
  it("alergias desde los avisos del CRM y VIP por etiqueta automática", () => {
    const s = summary(
      [
        res({ guestName: "Ana", guestAlerts: [{ kind: "allergy", level: "danger", label: "Alergia: Frutos secos" }] }),
        res({ guestName: "Luis", tableIds: ["t2"], guestAlerts: [{ kind: "vip", level: "vip", label: "VIP" }] }),
        res({ guestName: "Pasada", dateTime: at("12:00"), allergies: "Kiwi" }),
      ],
      at("18:00"),
    );
    const allergy = s.alerts.find((a) => a.kind === "allergy")!;
    expect(allergy.detail).toBe("Ana: Alergia: Frutos secos");
    expect(s.alerts.find((a) => a.kind === "vip")!.detail).toBe("Luis");
  });
  it("orden por gravedad", () => {
    const s = summary([res({ partySize: 9, tableIds: [], isVip: true })], at("18:00"));
    expect(s.alerts.map((a) => a.severity)).toEqual(["critical", "warning", "info"]);
  });
});

describe("utilidades", () => {
  it("allergyLabel combina CRM y reserva sin duplicar", () => {
    expect(allergyLabel({ allergies: "Kiwi", guestAlerts: [] })).toBe("Alergia: Kiwi");
    expect(
      allergyLabel({
        allergies: "kiwi",
        guestAlerts: [{ kind: "allergy", level: "danger", label: "Alergia: Kiwi" }],
      }),
    ).toBe("Alergia: Kiwi");
    expect(
      allergyLabel({
        allergies: "Celíaca",
        guestAlerts: [{ kind: "intolerance", level: "warning", label: "Intolerancia: Lactosa" }],
      }),
    ).toBe("Intolerancia: Lactosa · Reserva: Celíaca");
    expect(allergyLabel({ allergies: " ", guestAlerts: [] })).toBeNull();
  });
  it("pico de comensales simultáneos", () => {
    const p = peakConcurrentCovers([
      res({ dateTime: at("20:00"), partySize: 2 }),
      res({ dateTime: at("21:00"), partySize: 3 }),
      res({ dateTime: at("21:15"), partySize: 5, status: "CANCELLED" }),
    ]);
    expect(p.covers).toBe(5);
    expect(p.at?.toISOString()).toBe(at("21:00").toISOString());
  });
  it("conflictos de mesa solo si se solapan", () => {
    expect(
      findTableConflicts([res({ dateTime: at("13:00") }), res({ dateTime: at("15:00") })]),
    ).toHaveLength(0);
  });
});
