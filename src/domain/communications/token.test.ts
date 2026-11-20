import { describe, expect, it } from "vitest";
import {
  TOKEN_GRACE_SECONDS,
  buildReservationLinks,
  createReservationToken,
  verifyReservationToken,
} from "./token";

const SECRET = "test-secret";
const when = new Date("2026-12-12T20:30:00.000Z");
const before = new Date("2026-12-01T00:00:00Z");

describe("token de reserva", () => {
  it("firma y verifica el id de la reserva", () => {
    const token = createReservationToken("cmres123", when, SECRET);
    expect(verifyReservationToken(token, before, SECRET)).toMatchObject({
      ok: true,
      reservationId: "cmres123",
    });
  });

  it("rechaza tokens manipulados o firmados con otro secreto", () => {
    const token = createReservationToken("cmres123", when, SECRET);
    const [, exp, sig] = token.split(".");
    expect(verifyReservationToken(`otraReserva.${exp}.${sig}`, before, SECRET)).toEqual({
      ok: false,
      error: "BAD_SIGNATURE",
    });
    expect(verifyReservationToken(`cmres123.${Number(exp) + 999}.${sig}`, before, SECRET)).toEqual({
      ok: false,
      error: "BAD_SIGNATURE",
    });
    expect(verifyReservationToken(token, before, "otro-secreto")).toEqual({
      ok: false,
      error: "BAD_SIGNATURE",
    });
    expect(verifyReservationToken("basura", before, SECRET)).toEqual({
      ok: false,
      error: "MALFORMED",
    });
  });

  it("caduca unos días después de la reserva", () => {
    const token = createReservationToken("cmres123", when, SECRET);
    const justBefore = new Date(when.getTime() + TOKEN_GRACE_SECONDS * 1000 - 1000);
    const after = new Date(when.getTime() + TOKEN_GRACE_SECONDS * 1000 + 1000);
    expect(verifyReservationToken(token, justBefore, SECRET).ok).toBe(true);
    expect(verifyReservationToken(token, after, SECRET)).toEqual({ ok: false, error: "EXPIRED" });
  });

  it("no acepta ids con caracteres raros", () => {
    expect(() => createReservationToken("a.b", when, SECRET)).toThrow("INVALID_RESERVATION_ID");
  });

  it("construye los enlaces públicos", () => {
    expect(buildReservationLinks("a.b.c", "https://app.test/")).toEqual({
      manage: "https://app.test/r/a.b.c",
      cancel: "https://app.test/r/a.b.c?accion=cancelar",
      reconfirm: "https://app.test/r/a.b.c?accion=reconfirmar",
    });
  });
});
