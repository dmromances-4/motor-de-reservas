import { describe, expect, it } from "vitest";
import {
  canGuestCancel,
  canReconfirm,
  notificationsForUpdate,
  resolveInitialStatus,
  selectReconfirmationCandidates,
  type CommunicationSettingsLike,
  type ReconfirmationCandidate,
} from "./rules";

const now = new Date("2026-11-20T10:00:00.000Z");
const hours = (h: number) => new Date(now.getTime() + h * 3600 * 1000);

const enabled: CommunicationSettingsLike = {
  requiresManualValidation: false,
  groupRequestMinPartySize: null,
  reconfirmationEnabled: true,
  reconfirmationDaysBefore: 2,
};

function res(overrides: Partial<ReconfirmationCandidate> = {}): ReconfirmationCandidate {
  return {
    id: "r1",
    venueId: "v1",
    status: "CONFIRMED",
    dateTime: hours(30),
    reconfirmedAt: null,
    guestEmail: "ana@test.com",
    alreadyRequested: false,
    ...overrides,
  };
}

describe("selectReconfirmationCandidates (cron)", () => {
  const settings = new Map([
    ["v1", enabled],
    ["v2", { ...enabled, reconfirmationEnabled: false }],
    ["v3", { ...enabled, reconfirmationDaysBefore: 5 }],
  ]);

  it("selecciona reservas confirmadas dentro de la ventana de N días", () => {
    const out = selectReconfirmationCandidates([res()], settings, now);
    expect(out.map((r) => r.id)).toEqual(["r1"]);
  });

  it("respeta los días configurados por local", () => {
    const list = [
      res({ id: "lejos-v1", dateTime: hours(4 * 24) }),
      res({ id: "lejos-v3", venueId: "v3", dateTime: hours(4 * 24) }),
    ];
    expect(selectReconfirmationCandidates(list, settings, now).map((r) => r.id)).toEqual([
      "lejos-v3",
    ]);
  });

  it("excluye locales desactivados, ya reconfirmadas, ya pedidas, sin email o inminentes", () => {
    const list = [
      res({ id: "desactivado", venueId: "v2" }),
      res({ id: "sin-ajustes", venueId: "v9" }),
      res({ id: "reconfirmada", reconfirmedAt: hours(-1) }),
      res({ id: "pedida", alreadyRequested: true }),
      res({ id: "sin-email", guestEmail: null }),
      res({ id: "email-ficticio", guestEmail: "600@manual.local" }),
      res({ id: "pendiente", status: "PENDING" }),
      res({ id: "cancelada", status: "CANCELLED" }),
      res({ id: "inminente", dateTime: hours(1) }),
      res({ id: "pasada", dateTime: hours(-5) }),
    ];
    expect(selectReconfirmationCandidates(list, settings, now)).toEqual([]);
  });
});

describe("resolveInitialStatus", () => {
  it("por defecto confirma al momento", () => {
    expect(resolveInitialStatus({ source: "WIDGET", partySize: 2, settings: null })).toEqual({
      status: "CONFIRMED",
      notification: "CONFIRMATION",
    });
  });

  it("validación manual deja la reserva pendiente y envía «recibida»", () => {
    const settings = { ...enabled, requiresManualValidation: true };
    expect(resolveInitialStatus({ source: "WIDGET", partySize: 2, settings })).toEqual({
      status: "PENDING",
      notification: "RECEIVED",
    });
    // Las reservas que mete el personal se confirman siempre.
    expect(resolveInitialStatus({ source: "PHONE", partySize: 2, settings }).status).toBe(
      "CONFIRMED",
    );
  });

  it("grupos a partir del umbral son solicitudes de grupo", () => {
    const settings = { ...enabled, groupRequestMinPartySize: 8 };
    expect(resolveInitialStatus({ source: "MARKETPLACE", partySize: 8, settings })).toEqual({
      status: "GROUP_REQUESTED",
      notification: "GROUP_REQUEST",
    });
    expect(resolveInitialStatus({ source: "MARKETPLACE", partySize: 7, settings }).status).toBe(
      "CONFIRMED",
    );
  });
});

describe("notificationsForUpdate", () => {
  const base = { status: "CONFIRMED" as const, dateTime: hours(10), partySize: 2 };

  it("detecta validación, cancelación, no presentado y modificación", () => {
    expect(
      notificationsForUpdate({ previous: { ...base, status: "PENDING" }, next: base }),
    ).toEqual(["VALIDATED"]);
    expect(
      notificationsForUpdate({ previous: base, next: { ...base, status: "CANCELLED" } }),
    ).toEqual(["CANCELLATION"]);
    expect(
      notificationsForUpdate({ previous: base, next: { ...base, status: "NO_SHOW" } }),
    ).toEqual(["NO_SHOW"]);
    expect(notificationsForUpdate({ previous: base, next: { ...base, partySize: 4 } })).toEqual([
      "MODIFIED",
    ]);
  });

  it("no envía nada si no cambia nada relevante", () => {
    expect(notificationsForUpdate({ previous: base, next: { ...base } })).toEqual([]);
    expect(
      notificationsForUpdate({ previous: base, next: { ...base, status: "SEATED" } }),
    ).toEqual([]);
  });
});

describe("acciones del cliente", () => {
  it("solo reconfirma reservas confirmadas futuras y sin reconfirmar", () => {
    expect(canReconfirm({ status: "CONFIRMED", dateTime: hours(5), reconfirmedAt: null }, now)).toBe(true);
    expect(canReconfirm({ status: "CONFIRMED", dateTime: hours(5), reconfirmedAt: now }, now)).toBe(false);
    expect(canReconfirm({ status: "PENDING", dateTime: hours(5), reconfirmedAt: null }, now)).toBe(false);
    expect(canReconfirm({ status: "CONFIRMED", dateTime: hours(-1), reconfirmedAt: null }, now)).toBe(false);
  });

  it("respeta la antelación mínima de cancelación del local", () => {
    expect(canGuestCancel({ status: "CONFIRMED", dateTime: hours(30) }, 24, now)).toBe(true);
    expect(canGuestCancel({ status: "CONFIRMED", dateTime: hours(10) }, 24, now)).toBe(false);
    expect(canGuestCancel({ status: "CANCELLED", dateTime: hours(30) }, 24, now)).toBe(false);
  });
});
