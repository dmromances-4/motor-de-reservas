import { describe, expect, it } from "vitest";
import {
  isFreeCancellation,
  noShowPenaltyCents,
  resolveGuarantee,
  type GuaranteePolicy,
} from "./guarantee";

const policy = (overrides: Partial<GuaranteePolicy> = {}): GuaranteePolicy => ({
  guaranteeMode: "DEPOSIT",
  depositPerPersonCents: 1000,
  guaranteeMinPartySize: null,
  guaranteeDates: [],
  noShowFeeCents: 2500,
  ...overrides,
});

describe("resolveGuarantee", () => {
  it("sin garantía configurada no exige nada", () => {
    expect(resolveGuarantee(policy({ guaranteeMode: "NONE" }), 8, "2026-12-31")).toEqual({
      required: false,
    });
  });

  it("depósito por persona sin condiciones aplica a todas las reservas", () => {
    expect(resolveGuarantee(policy(), 3, "2026-12-01")).toEqual({
      required: true,
      mode: "DEPOSIT",
      perPersonCents: 1000,
      amountCents: 3000,
    });
  });

  it("un depósito de 0 € equivale a no exigir garantía", () => {
    expect(resolveGuarantee(policy({ depositPerPersonCents: 0 }), 3, "2026-12-01").required).toBe(
      false,
    );
  });

  it("solo grupos desde el tamaño mínimo o fechas concretas", () => {
    const p = policy({ guaranteeMinPartySize: 6, guaranteeDates: ["2026-12-31"] });
    expect(resolveGuarantee(p, 4, "2026-12-01").required).toBe(false);
    expect(resolveGuarantee(p, 6, "2026-12-01").required).toBe(true);
    expect(resolveGuarantee(p, 2, "2026-12-31").required).toBe(true);
  });

  it("garantía con tarjeta informa de la penalización", () => {
    expect(resolveGuarantee(policy({ guaranteeMode: "CARD" }), 2, "2026-12-01")).toEqual({
      required: true,
      mode: "CARD",
      noShowFeeCents: 2500,
    });
  });

  it("modo desconocido se trata como sin garantía", () => {
    expect(resolveGuarantee(policy({ guaranteeMode: "???" }), 2, "2026-12-01").required).toBe(false);
  });
});

describe("penalización y cancelación", () => {
  it("la penalización no-show es por persona", () => {
    expect(noShowPenaltyCents(2500, 4)).toBe(10000);
    expect(noShowPenaltyCents(0, 4)).toBe(0);
  });

  it("cancelación gratuita con la antelación configurada", () => {
    const start = new Date("2026-12-01T21:00:00Z");
    expect(isFreeCancellation(start, 24, new Date("2026-11-30T20:00:00Z"))).toBe(true);
    expect(isFreeCancellation(start, 24, new Date("2026-11-30T22:00:00Z"))).toBe(false);
  });
});
