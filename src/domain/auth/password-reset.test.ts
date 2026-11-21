import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  findUserByEmail: vi.fn(),
  tokenUpdateMany: vi.fn(),
  tokenCreate: vi.fn(),
  tokenFindUnique: vi.fn(),
  userUpdate: vi.fn(),
  transaction: vi.fn(),
  sendAccountEmail: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const passwordResetToken = {
    updateMany: m.tokenUpdateMany,
    create: m.tokenCreate,
    findUnique: m.tokenFindUnique,
  };
  const prisma = {
    passwordResetToken,
    user: { update: m.userUpdate },
    $transaction: m.transaction,
  };
  return { prisma };
});
vi.mock("./session-user", () => ({ findUserByEmail: m.findUserByEmail }));
vi.mock("@/domain/notifications/service", () => ({ sendAccountEmail: m.sendAccountEmail }));

import { RESET_TOKEN_TTL_MS, requestPasswordReset, resetPasswordWithToken } from "./password-reset";
import { hashToken } from "./tokens";

beforeEach(() => {
  vi.clearAllMocks();
  m.transaction.mockImplementation(async (arg: unknown) => {
    if (typeof arg === "function") {
      return arg({ passwordResetToken: { updateMany: m.tokenUpdateMany }, user: { update: m.userUpdate } });
    }
    return Promise.all(arg as Promise<unknown>[]);
  });
  m.tokenUpdateMany.mockResolvedValue({ count: 1 });
  m.tokenCreate.mockResolvedValue({});
  m.sendAccountEmail.mockResolvedValue({ sent: false });
});

describe("requestPasswordReset", () => {
  it("respuesta neutra si el email no existe (no envía nada)", async () => {
    m.findUserByEmail.mockResolvedValue(null);
    expect(await requestPasswordReset({ email: "nadie@x.com", ip: "1.0.0.1" })).toEqual({ status: "ok" });
    expect(m.sendAccountEmail).not.toHaveBeenCalled();
    expect(m.tokenCreate).not.toHaveBeenCalled();
  });

  it("crea un token hasheado de 1 h, invalida los anteriores y envía el enlace", async () => {
    m.findUserByEmail.mockResolvedValue({ id: "u1", email: "ana@x.com", name: "Ana" });
    const before = Date.now();
    expect(await requestPasswordReset({ email: "Ana@X.com", ip: "1.0.0.2" })).toEqual({ status: "ok" });

    expect(m.tokenUpdateMany).toHaveBeenCalledWith({
      where: { userId: "u1", usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    const created = m.tokenCreate.mock.calls[0][0].data;
    expect(created.userId).toBe("u1");
    expect(created.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(created.expiresAt.getTime() - before).toBeGreaterThanOrEqual(RESET_TOKEN_TTL_MS - 1000);
    expect(created.expiresAt.getTime() - before).toBeLessThanOrEqual(RESET_TOKEN_TTL_MS + 1000);

    const email = m.sendAccountEmail.mock.calls[0][0];
    expect(email).toMatchObject({ kind: "PASSWORD_RESET", to: "ana@x.com" });
    const token = new URL(email.link).searchParams.get("token")!;
    // En la base solo está el hash del token del enlace.
    expect(hashToken(token)).toBe(created.tokenHash);
    expect(email.html).toContain(email.link.replace(/&/g, "&amp;"));
  });

  it("limita por IP (aviso) y por email (silencioso)", async () => {
    m.findUserByEmail.mockResolvedValue({ id: "u1", email: "b@x.com", name: "B" });
    for (let i = 0; i < 3; i++) await requestPasswordReset({ email: "b@x.com", ip: `2.0.0.${i}` });
    expect(m.sendAccountEmail).toHaveBeenCalledTimes(3);
    expect(await requestPasswordReset({ email: "b@x.com", ip: "2.0.0.9" })).toEqual({ status: "ok" });
    expect(m.sendAccountEmail).toHaveBeenCalledTimes(3);

    m.findUserByEmail.mockResolvedValue(null);
    for (let i = 0; i < 5; i++) await requestPasswordReset({ email: `c${i}@x.com`, ip: "3.3.3.3" });
    expect(await requestPasswordReset({ email: "c9@x.com", ip: "3.3.3.3" })).toEqual({ status: "rate_limited" });
  });
});

describe("resetPasswordWithToken", () => {
  const token = "t".repeat(43);
  const validRecord = () => ({
    usedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    user: { id: "u1", accountType: "DINER" },
  });

  it("rechaza contraseñas débiles antes de mirar el token", async () => {
    const res = await resetPasswordWithToken({ token, password: "corta", ip: "4.0.0.1" });
    expect(res).toMatchObject({ ok: false, error: "WEAK_PASSWORD" });
    expect(m.tokenFindUnique).not.toHaveBeenCalled();
  });

  it("rechaza tokens caducados o usados", async () => {
    m.tokenFindUnique.mockResolvedValue({ ...validRecord(), expiresAt: new Date(Date.now() - 1) });
    expect(await resetPasswordWithToken({ token, password: "NuevaClave9", ip: "4.0.0.2" })).toMatchObject({
      ok: false,
      error: "INVALID_TOKEN",
    });
    m.tokenFindUnique.mockResolvedValue({ ...validRecord(), usedAt: new Date() });
    expect(await resetPasswordWithToken({ token, password: "NuevaClave9", ip: "4.0.0.2" })).toMatchObject({
      ok: false,
      error: "INVALID_TOKEN",
    });
    expect(m.userUpdate).not.toHaveBeenCalled();
  });

  it("cambia la contraseña, consume el token de forma atómica y cierra sesiones", async () => {
    m.tokenFindUnique.mockResolvedValue(validRecord());
    const res = await resetPasswordWithToken({ token, password: "NuevaClave9", ip: "4.0.0.3" });
    expect(res).toEqual({ ok: true, accountType: "DINER" });
    expect(m.tokenFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tokenHash: hashToken(token) } }),
    );
    expect(m.tokenUpdateMany.mock.calls[0][0].where).toMatchObject({ tokenHash: hashToken(token), usedAt: null });
    const data = m.userUpdate.mock.calls[0][0].data;
    expect(data.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(data.passwordChangedAt).toBeInstanceOf(Date);
  });

  it("si otra petición consumió el token antes (carrera), no cambia nada", async () => {
    m.tokenFindUnique.mockResolvedValue(validRecord());
    m.tokenUpdateMany.mockResolvedValueOnce({ count: 0 });
    expect(await resetPasswordWithToken({ token, password: "NuevaClave9", ip: "4.0.0.4" })).toMatchObject({
      ok: false,
      error: "INVALID_TOKEN",
    });
    expect(m.userUpdate).not.toHaveBeenCalled();
  });
});
