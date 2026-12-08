import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  userUpdateMany: vi.fn(),
  tokenUpdateMany: vi.fn(),
  tokenCreate: vi.fn(),
  tokenFindUnique: vi.fn(),
  sendAccountEmail: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const emailVerificationToken = {
    updateMany: m.tokenUpdateMany,
    create: m.tokenCreate,
    findUnique: m.tokenFindUnique,
  };
  const user = { findUnique: m.userFindUnique, updateMany: m.userUpdateMany };
  return {
    prisma: {
      user,
      emailVerificationToken,
      $transaction: async (arg: unknown) =>
        typeof arg === "function"
          ? arg({ user, emailVerificationToken })
          : Promise.all(arg as Promise<unknown>[]),
    },
  };
});
vi.mock("@/domain/notifications/service", () => ({ sendAccountEmail: m.sendAccountEmail }));

import {
  VERIFY_TOKEN_TTL_MS,
  buildVerifyEmailUrl,
  canPerformSensitiveAction,
  resendVerificationEmail,
  sendVerificationEmail,
  verifyEmailWithToken,
} from "./email-verification";
import { hashToken } from "./tokens";

const unverified = { id: "u1", email: "ana@rest.com", name: "Ana", emailVerified: null };

beforeEach(() => {
  vi.clearAllMocks();
  m.userFindUnique.mockResolvedValue(unverified);
  m.tokenUpdateMany.mockResolvedValue({ count: 1 });
  m.tokenCreate.mockResolvedValue({});
  m.userUpdateMany.mockResolvedValue({ count: 1 });
  m.sendAccountEmail.mockResolvedValue({ sent: false });
});

describe("canPerformSensitiveAction", () => {
  it("solo con el email verificado", () => {
    expect(canPerformSensitiveAction({ emailVerified: new Date() })).toBe(true);
    expect(canPerformSensitiveAction({ emailVerified: null })).toBe(false);
    expect(canPerformSensitiveAction(null)).toBe(false);
  });
});

describe("sendVerificationEmail", () => {
  it("crea un token hasheado de 24 h, invalida los anteriores y envía el enlace", async () => {
    const before = Date.now();
    expect(await sendVerificationEmail("u1")).toEqual({ status: "not_sent" });

    expect(m.tokenUpdateMany).toHaveBeenCalledWith({
      where: { userId: "u1", usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    const created = m.tokenCreate.mock.calls[0][0].data;
    expect(created.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    const ttl = created.expiresAt.getTime() - before;
    expect(ttl).toBeGreaterThanOrEqual(VERIFY_TOKEN_TTL_MS - 1000);
    expect(ttl).toBeLessThanOrEqual(VERIFY_TOKEN_TTL_MS + 1000);

    const email = m.sendAccountEmail.mock.calls[0][0];
    expect(email).toMatchObject({ kind: "EMAIL_VERIFICATION", to: "ana@rest.com" });
    const token = new URL(email.link).searchParams.get("token")!;
    expect(hashToken(token)).toBe(created.tokenHash);
    expect(email.text).toContain("24 horas");
  });

  it("no envía nada si ya está verificado", async () => {
    m.userFindUnique.mockResolvedValue({ ...unverified, emailVerified: new Date() });
    expect(await sendVerificationEmail("u1")).toEqual({ status: "already_verified" });
    expect(m.sendAccountEmail).not.toHaveBeenCalled();
  });

  it("construye el enlace sobre la URL base configurada", () => {
    expect(buildVerifyEmailUrl("abc", "https://app.example.com/")).toBe(
      "https://app.example.com/verify-email?token=abc",
    );
  });
});

describe("resendVerificationEmail", () => {
  it("aplica una espera de 1 minuto entre reenvíos", async () => {
    m.userFindUnique.mockResolvedValue({ ...unverified, id: "cool" });
    expect(await resendVerificationEmail({ userId: "cool", ip: "9.0.0.1" })).toMatchObject({ ok: true });
    expect(await resendVerificationEmail({ userId: "cool", ip: "9.0.0.1" })).toMatchObject({
      ok: false,
      error: "RATE_LIMITED",
    });
    expect(m.sendAccountEmail).toHaveBeenCalledTimes(1);
  });

  it("limita a 5 por hora por usuario", async () => {
    vi.useFakeTimers();
    try {
      m.userFindUnique.mockResolvedValue({ ...unverified, id: "many" });
      const results = [];
      for (let i = 0; i < 6; i++) {
        results.push(await resendVerificationEmail({ userId: "many", ip: `9.1.0.${i}` }));
        vi.advanceTimersByTime(61_000);
      }
      expect(results.slice(0, 5).every((r) => r.ok)).toBe(true);
      expect(results[5]).toMatchObject({ ok: false, error: "RATE_LIMITED" });
      expect(m.sendAccountEmail).toHaveBeenCalledTimes(5);
    } finally {
      vi.useRealTimers();
    }
  });

  it("no reenvía a cuentas ya verificadas", async () => {
    m.userFindUnique.mockResolvedValue({ ...unverified, id: "ok", emailVerified: new Date() });
    expect(await resendVerificationEmail({ userId: "ok", ip: "9.2.0.1" })).toMatchObject({
      ok: false,
      error: "ALREADY_VERIFIED",
    });
    expect(m.sendAccountEmail).not.toHaveBeenCalled();
  });
});

describe("verifyEmailWithToken", () => {
  const token = "t".repeat(43);
  const record = (over: Record<string, unknown> = {}) => ({
    tokenHash: hashToken(token),
    usedAt: null,
    expiresAt: new Date(Date.now() + 3_600_000),
    user: { id: "u1", accountType: "STAFF", emailVerified: null },
    ...over,
  });

  it("marca el email como verificado y consume el token", async () => {
    m.tokenFindUnique.mockResolvedValue(record());
    expect(await verifyEmailWithToken({ token, ip: "8.0.0.1" })).toEqual({
      ok: true,
      accountType: "STAFF",
      alreadyVerified: false,
    });
    expect(m.tokenUpdateMany).toHaveBeenCalledWith({
      where: { tokenHash: hashToken(token), usedAt: null, expiresAt: { gt: expect.any(Date) } },
      data: { usedAt: expect.any(Date) },
    });
    expect(m.userUpdateMany).toHaveBeenCalledWith({
      where: { id: "u1", emailVerified: null },
      data: { emailVerified: expect.any(Date) },
    });
  });

  it("rechaza tokens desconocidos, caducados o ya usados", async () => {
    m.tokenFindUnique.mockResolvedValueOnce(null);
    expect(await verifyEmailWithToken({ token, ip: "8.0.0.2" })).toEqual({ ok: false, error: "INVALID_TOKEN" });
    m.tokenFindUnique.mockResolvedValueOnce(record({ expiresAt: new Date(Date.now() - 1000) }));
    expect(await verifyEmailWithToken({ token, ip: "8.0.0.2" })).toEqual({ ok: false, error: "INVALID_TOKEN" });
    m.tokenFindUnique.mockResolvedValueOnce(record({ usedAt: new Date() }));
    expect(await verifyEmailWithToken({ token, ip: "8.0.0.2" })).toEqual({ ok: false, error: "INVALID_TOKEN" });
    expect(await verifyEmailWithToken({ token: "corto", ip: "8.0.0.2" })).toEqual({
      ok: false,
      error: "INVALID_TOKEN",
    });
    expect(m.userUpdateMany).not.toHaveBeenCalled();
  });

  it("un enlace ya usado de una cuenta verificada cuenta como éxito", async () => {
    m.tokenFindUnique.mockResolvedValue(
      record({ usedAt: new Date(), user: { id: "u1", accountType: "DINER", emailVerified: new Date() } }),
    );
    expect(await verifyEmailWithToken({ token, ip: "8.0.0.3" })).toEqual({
      ok: true,
      accountType: "DINER",
      alreadyVerified: true,
    });
  });

  it("si otra petición consumió el token a la vez, no verifica dos veces", async () => {
    m.tokenFindUnique.mockResolvedValue(record());
    m.tokenUpdateMany.mockResolvedValueOnce({ count: 0 });
    m.userFindUnique.mockResolvedValue({ emailVerified: null });
    expect(await verifyEmailWithToken({ token, ip: "8.0.0.4" })).toEqual({ ok: false, error: "INVALID_TOKEN" });
    expect(m.userUpdateMany).not.toHaveBeenCalled();
  });
});
