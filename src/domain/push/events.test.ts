import { describe, expect, it } from "vitest";
import { buildReservationPayload, wantsEvent } from "./events";
import { getVapidConfig } from "./config";

const reservation = {
  id: "res_123",
  dateTime: new Date("2026-11-21T20:00:00Z"),
  partySize: 4,
  source: "MARKETPLACE",
  guest: { firstName: "Ana", lastName: "García" },
  venue: { name: "La Trattoria", timezone: "Europe/Madrid" },
};

describe("buildReservationPayload", () => {
  it("abre la reserva en el dashboard al pulsar", () => {
    const p = buildReservationPayload("NEW_RESERVATION", reservation);
    expect(p.url).toBe("/dashboard/reservations/res_123");
    expect(p.tag).toBe("reservation-res_123");
    expect(p.title).toContain("Nueva reserva (marketplace)");
    expect(p.title).toContain("La Trattoria");
    expect(p.body).toContain("Ana García");
    expect(p.body).toContain("4 personas");
    expect(p.body).toContain("21:00");
  });

  it("usa títulos distintos por evento", () => {
    expect(buildReservationPayload("CANCELLATION", reservation).title).toMatch(
      /cancelada por el cliente/,
    );
    expect(buildReservationPayload("PENDING_REQUEST", reservation).title).toMatch(
      /pendiente de validar/,
    );
    expect(buildReservationPayload("MODIFICATION", reservation).title).toMatch(
      /modificada/,
    );
  });
});

describe("wantsEvent", () => {
  it("sin preferencias guardadas recibe todo", () => {
    expect(wantsEvent(null, "CANCELLATION")).toBe(true);
  });
});

describe("getVapidConfig", () => {
  it("devuelve null si falta alguna variable", () => {
    expect(getVapidConfig({ VAPID_PUBLIC_KEY: "a", VAPID_PRIVATE_KEY: "b" })).toBeNull();
    expect(
      getVapidConfig({
        VAPID_PUBLIC_KEY: "a",
        VAPID_PRIVATE_KEY: "b",
        VAPID_SUBJECT: "mailto:x@y.z",
      }),
    ).toEqual({ publicKey: "a", privateKey: "b", subject: "mailto:x@y.z" });
  });
});
