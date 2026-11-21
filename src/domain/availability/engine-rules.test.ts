import { describe, expect, it } from "vitest";
import { calculateSlots, validateSlotAvailable } from "./engine";
import type { AvailabilityInput, OnlineRules } from "./types";

// 2026-06-10 es miércoles (dayOfWeek 3). Madrid en verano = UTC+2.
const DATE = "2026-06-10";
const at = (hhmm: string) => new Date(`${DATE}T${hhmm}:00+02:00`);
const iso = (hhmm: string) => at(hhmm).toISOString();
const times = (input: AvailabilityInput) =>
  calculateSlots(input).map((s) =>
    new Date(s.dateTime).toLocaleTimeString("es-ES", {
      timeZone: "Europe/Madrid",
      hour: "2-digit",
      minute: "2-digit",
    }),
  );

const online = (overrides: Partial<OnlineRules> = {}): OnlineRules => ({
  now: new Date("2026-06-01T10:00:00+02:00"),
  minAdvanceMinutes: 0,
  maxAdvanceDays: 90,
  maxOnlinePartySize: null,
  walkInReservedCovers: 0,
  ...overrides,
});

const base = (overrides: Partial<AvailabilityInput> = {}): AvailabilityInput => ({
  date: DATE,
  partySize: 2,
  venue: {
    timezone: "Europe/Madrid",
    capacityMode: "simple",
    totalCapacity: 20,
    slotIntervalMinutes: 30,
    bufferMinutes: 0,
    maxPartySize: 12,
  },
  service: {
    id: "cena",
    durationMinutes: 90,
    schedules: [{ dayOfWeek: 3, openTime: "20:00", closeTime: "23:00", isActive: true }],
  },
  existingReservations: [],
  blocks: [],
  ...overrides,
});

const reservation = (hhmm: string, partySize: number, status = "CONFIRMED") => ({
  dateTime: at(hhmm),
  partySize,
  durationMinutes: 90,
  status,
});

describe("duración por tamaño de grupo", () => {
  const durationRules = [
    { minParty: 1, maxParty: 2, minutes: 90 },
    { minParty: 3, maxParty: 4, minutes: 105 },
    { minParty: 5, maxParty: null, minutes: 120 },
  ];

  it("usa la duración del tramo y la expone en el slot", () => {
    const slots = calculateSlots(base({ partySize: 4, durationRules }));
    expect(slots[0].durationMinutes).toBe(105);
  });

  it("un grupo grande tiene menos slots porque debe terminar antes del cierre", () => {
    expect(times(base({ partySize: 2, durationRules }))).toEqual([
      "20:00",
      "20:30",
      "21:00",
      "21:30",
    ]);
    expect(times(base({ partySize: 6, durationRules }))).toEqual(["20:00", "20:30", "21:00"]);
  });

  it("sin tramo que encaje usa la duración del servicio", () => {
    const slots = calculateSlots(
      base({ partySize: 2, durationRules: [{ minParty: 5, maxParty: null, minutes: 150 }] }),
    );
    expect(slots[0].durationMinutes).toBe(90);
  });

  it("la ocupación usa la duración real de cada reserva", () => {
    // Un grupo de 6 a las 20:00 con 120 min ocupa hasta las 22:00.
    const input = base({
      durationRules,
      venue: { ...base().venue, totalCapacity: 12 },
      existingReservations: [{ ...reservation("20:00", 6), durationMinutes: 120 }],
    });
    expect(times({ ...input, partySize: 7 })).toEqual([]);
    expect(times({ ...input, partySize: 6 })).toContain("20:00");
  });
});

describe("intervalo y última hora de reserva", () => {
  it("el intervalo del servicio sustituye al del local", () => {
    const input = base({ service: { ...base().service, slotIntervalMinutes: 15 } });
    expect(times(input).slice(0, 3)).toEqual(["20:00", "20:15", "20:30"]);
  });

  it("la última hora de reserva limita el último slot", () => {
    const input = base({
      service: {
        ...base().service,
        schedules: [
          {
            dayOfWeek: 3,
            openTime: "20:00",
            closeTime: "23:30",
            lastBookingTime: "22:30",
            isActive: true,
          },
        ],
      },
    });
    expect(times(input).at(-1)).toBe("22:30");
  });

  it("la última hora nunca supera el cierre", () => {
    const input = base({
      service: {
        ...base().service,
        schedules: [
          {
            dayOfWeek: 3,
            openTime: "20:00",
            closeTime: "21:00",
            lastBookingTime: "23:00",
            isActive: true,
          },
        ],
      },
    });
    expect(times(input).at(-1)).toBe("21:00");
  });

  it("soporta servicios que cruzan medianoche", () => {
    const input = base({
      service: {
        ...base().service,
        schedules: [{ dayOfWeek: 3, openTime: "22:00", closeTime: "01:00", isActive: true }],
      },
    });
    expect(times(input)).toEqual(["22:00", "22:30", "23:00", "23:30"]);
  });

  it("aplica el horario especial de una excepción en lugar del semanal", () => {
    const input = base({
      scheduleOverride: { openTime: "19:00", closeTime: "21:00", lastBookingTime: null },
    });
    expect(times(input)).toEqual(["19:00", "19:30"]);
  });
});

describe("control de entradas por slot (solo online)", () => {
  const paced = (maxCoversPerSlot: number | null, maxReservationsPerSlot: number | null = null) =>
    base({
      online: online(),
      service: { ...base().service, maxCoversPerSlot, maxReservationsPerSlot },
      existingReservations: [reservation("20:00", 4), reservation("20:00", 2)],
    });

  it("bloquea el slot cuando se superan los cubiertos que entran a la vez", () => {
    const input = paced(7);
    expect(times(input)).not.toContain("20:00");
    expect(times(input)).toContain("20:30");
    // Con límite 8 caben justo 2 pax (6 + 2 = 8), pero no 3.
    expect(times(paced(8))).toContain("20:00");
    expect(times({ ...paced(8), partySize: 3 })).not.toContain("20:00");
  });

  it("permite el slot si aún cabe dentro del límite", () => {
    expect(times(paced(10))).toContain("20:00");
  });

  it("limita el número de reservas que empiezan en el slot", () => {
    expect(times(paced(null, 2))).not.toContain("20:00");
    expect(times(paced(null, 3))).toContain("20:00");
  });

  it("las reservas canceladas no cuentan para el control de entradas", () => {
    const input = base({
      online: online(),
      service: { ...base().service, maxCoversPerSlot: 4 },
      existingReservations: [reservation("20:00", 4, "CANCELLED")],
    });
    expect(times(input)).toContain("20:00");
  });

  it("el equipo (sin reglas online) no está limitado por el control de entradas", () => {
    const input = { ...paced(4), online: undefined };
    expect(times(input)).toContain("20:00");
  });
});

describe("aforo por turno (solo online)", () => {
  it("cierra el turno cuando se alcanza el aforo del servicio", () => {
    const input = base({
      online: online(),
      service: { ...base().service, maxCoversPerService: 10 },
      existingReservations: [reservation("20:00", 4), reservation("22:00", 4)],
    });
    expect(times({ ...input, partySize: 2 }).length).toBeGreaterThan(0);
    expect(times({ ...input, partySize: 3 })).toEqual([]);
  });
});

describe("antelación mínima y máxima", () => {
  it("no ofrece slots con menos antelación de la mínima", () => {
    const input = base({
      online: online({ now: new Date(`${DATE}T18:30:00+02:00`), minAdvanceMinutes: 120 }),
    });
    expect(times(input)[0]).toBe("20:30");
  });

  it("nunca ofrece online slots ya pasados", () => {
    const input = base({ online: online({ now: new Date(`${DATE}T21:10:00+02:00`) }) });
    expect(times(input)).toEqual(["21:30"]);
  });

  it("no ofrece fechas más allá de la antelación máxima", () => {
    expect(times(base({ online: online({ maxAdvanceDays: 8 }) }))).toEqual([]);
    expect(times(base({ online: online({ maxAdvanceDays: 9 }) })).length).toBeGreaterThan(0);
  });

  it("no ofrece fechas pasadas online", () => {
    const input = base({ online: online({ now: new Date("2026-06-11T10:00:00+02:00") }) });
    expect(times(input)).toEqual([]);
  });
});

describe("tamaño máximo online", () => {
  it("rechaza grupos por encima del máximo online", () => {
    const input = base({ partySize: 7, online: online({ maxOnlinePartySize: 6 }) });
    expect(calculateSlots(input)).toEqual([]);
  });

  it("el equipo puede reservar hasta el máximo del local", () => {
    expect(calculateSlots(base({ partySize: 7 })).length).toBeGreaterThan(0);
  });
});

describe("plazas reservadas para walk-in / teléfono", () => {
  it("modo simple: online no puede usar los cubiertos reservados", () => {
    const input = base({
      partySize: 4,
      online: online({ walkInReservedCovers: 6 }),
      existingReservations: [reservation("20:00", 12)],
    });
    // 20 - 6 reservados - 12 ocupados = 2 < 4
    expect(times(input)).not.toContain("20:00");
    // El equipo sí ve las 8 plazas restantes.
    expect(times({ ...input, online: undefined })).toContain("20:00");
  });

  it("modo mesas: online no ofrece mesas marcadas solo para walk-in", () => {
    const input = base({
      online: online(),
      venue: { ...base().venue, capacityMode: "tables" },
      tables: [
        { id: "t1", minCapacity: 1, maxCapacity: 4, status: "FREE", onlineBookable: false },
        { id: "t2", minCapacity: 1, maxCapacity: 4, status: "FREE", onlineBookable: true },
      ],
    });
    expect(calculateSlots(input)[0].tableIds).toEqual(["t2"]);

    const onlyWalkIn = { ...input, tables: [input.tables![0]] };
    expect(calculateSlots(onlyWalkIn)).toEqual([]);
    expect(calculateSlots({ ...onlyWalkIn, online: undefined })[0].tableIds).toEqual(["t1"]);
  });
});

describe("validateSlotAvailable con reglas", () => {
  it("rechaza un slot bloqueado por el control de entradas", () => {
    const input = base({
      online: online(),
      service: { ...base().service, maxCoversPerSlot: 6 },
      existingReservations: [reservation("20:00", 6)],
    });
    expect(validateSlotAvailable(input, iso("20:00"))).toBe(false);
    expect(validateSlotAvailable(input, iso("20:30"))).toBe(true);
  });
});
