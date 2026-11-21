import { describe, expect, it } from "vitest";
import { availabilityRulesSchema, policiesSchema } from "./booking-rules";

const rules = {
  capacityMode: "simple",
  totalCapacity: 60,
  slotIntervalMinutes: 15,
  bufferMinutes: 15,
  maxPartySize: 12,
  maxOnlinePartySize: 8,
  minAdvanceMinutes: 120,
  maxAdvanceDays: 60,
  walkInReservedCovers: 10,
  waitlistEnabled: true,
  durationRules: [
    { minParty: 1, maxParty: 2, minutes: 90 },
    { minParty: 3, maxParty: 4, minutes: 105 },
    { minParty: 5, maxParty: null, minutes: 120 },
  ],
  services: [{ serviceId: "s1", maxCoversPerService: 80, maxCoversPerSlot: 20, maxReservationsPerSlot: null }],
  walkInTableIds: [],
};

describe("availabilityRulesSchema", () => {
  it("acepta la configuración de ejemplo (1–2: 90, 3–4: 105, 5+: 120)", () => {
    expect(availabilityRulesSchema.safeParse(rules).success).toBe(true);
  });
  it("el máximo online no puede superar el del local", () => {
    expect(availabilityRulesSchema.safeParse({ ...rules, maxOnlinePartySize: 20 }).success).toBe(false);
  });
  it("detecta tramos de duración solapados", () => {
    const r = availabilityRulesSchema.safeParse({
      ...rules,
      durationRules: [
        { minParty: 1, maxParty: 4, minutes: 90 },
        { minParty: 3, maxParty: null, minutes: 120 },
      ],
    });
    expect(r.success).toBe(false);
  });
  it("walk-in no puede dejar el local sin plazas online", () => {
    expect(availabilityRulesSchema.safeParse({ ...rules, walkInReservedCovers: 60 }).success).toBe(false);
  });
  it("cubiertos por franja no superan el aforo del turno", () => {
    const r = availabilityRulesSchema.safeParse({
      ...rules,
      services: [{ serviceId: "s1", maxCoversPerService: 10, maxCoversPerSlot: 20, maxReservationsPerSlot: null }],
    });
    expect(r.success).toBe(false);
  });
});

describe("policiesSchema", () => {
  const base = {
    cancellationHours: 24,
    guaranteeMode: "NONE",
    depositPerPersonCents: 0,
    guaranteeMinPartySize: null,
    guaranteeDates: [],
    noShowFeeCents: 0,
    termsText: "",
    depositAmountCents: 0,
  };
  it("sin garantía es válida", () => {
    expect(policiesSchema.parse(base).termsText).toBeNull();
  });
  it("depósito exige importe", () => {
    expect(policiesSchema.safeParse({ ...base, guaranteeMode: "DEPOSIT" }).success).toBe(false);
    expect(
      policiesSchema.safeParse({ ...base, guaranteeMode: "DEPOSIT", depositPerPersonCents: 1000 }).success,
    ).toBe(true);
  });
  it("tarjeta exige penalización", () => {
    expect(policiesSchema.safeParse({ ...base, guaranteeMode: "CARD" }).success).toBe(false);
  });
  it("ordena y quita fechas duplicadas", () => {
    const p = policiesSchema.parse({ ...base, guaranteeDates: ["2026-12-31", "2026-12-24", "2026-12-31"] });
    expect(p.guaranteeDates).toEqual(["2026-12-24", "2026-12-31"]);
  });
});
