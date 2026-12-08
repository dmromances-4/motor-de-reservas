import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  venueFindUnique: vi.fn(),
  userFindUnique: vi.fn(),
  userCreate: vi.fn(),
  userDelete: vi.fn(),
  membershipFindUnique: vi.fn(),
  membershipFindFirst: vi.fn(),
  membershipCount: vi.fn(),
  membershipUpdate: vi.fn(),
  membershipDelete: vi.fn(),
  membershipUpsert: vi.fn(),
  invitationUpdateMany: vi.fn(),
  invitationCreate: vi.fn(),
  invitationFindUnique: vi.fn(),
  userUpdateMany: vi.fn(),
  findUserByEmail: vi.fn(),
  sendAccountEmail: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const tx = {
    venueInvitation: { updateMany: m.invitationUpdateMany },
    membership: { upsert: m.membershipUpsert },
    user: { updateMany: m.userUpdateMany },
  };
  return {
    prisma: {
      venue: { findUnique: m.venueFindUnique },
      user: { findUnique: m.userFindUnique, create: m.userCreate, delete: m.userDelete },
      membership: {
        findUnique: m.membershipFindUnique,
        findFirst: m.membershipFindFirst,
        count: m.membershipCount,
        update: m.membershipUpdate,
        delete: m.membershipDelete,
      },
      venueInvitation: {
        updateMany: m.invitationUpdateMany,
        create: m.invitationCreate,
        findUnique: m.invitationFindUnique,
      },
      $transaction: async (arg: unknown) =>
        typeof arg === "function" ? arg(tx) : Promise.all(arg as Promise<unknown>[]),
    },
  };
});
vi.mock("@/domain/auth/session-user", () => ({ findUserByEmail: m.findUserByEmail }));
vi.mock("@/domain/notifications/service", () => ({ sendAccountEmail: m.sendAccountEmail }));

import {
  acceptInvitationForUser,
  acceptInvitationWithPassword,
  changeMemberRole,
  inviteMember,
  removeMember,
} from "./team-service";
import { hashToken } from "@/domain/auth/tokens";
import { canManageTeam } from "@/domain/venue/permissions";

const futureInvite = (over: Record<string, unknown> = {}) => ({
  id: "inv1",
  email: "nuevo@rest.com",
  role: "MANAGER",
  venueId: "v1",
  acceptedAt: null,
  revokedAt: null,
  expiresAt: new Date(Date.now() + 86_400_000),
  venue: { name: "Trattoria" },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.venueFindUnique.mockResolvedValue({ id: "v1", name: "Trattoria" });
  m.userFindUnique.mockResolvedValue({ name: "Dueña", emailVerified: new Date() });
  m.findUserByEmail.mockResolvedValue(null);
  m.invitationUpdateMany.mockResolvedValue({ count: 1 });
  m.invitationCreate.mockImplementation(async ({ data }) => ({ id: "inv1", ...data }));
  m.sendAccountEmail.mockResolvedValue({ sent: false });
  m.membershipUpsert.mockResolvedValue({});
  m.userUpdateMany.mockResolvedValue({ count: 1 });
});

describe("permisos", () => {
  it("solo propietario o superadmin gestionan el equipo", () => {
    expect(canManageTeam("OWNER")).toBe(true);
    expect(canManageTeam("MANAGER")).toBe(false);
    expect(canManageTeam("HOST")).toBe(false);
    expect(canManageTeam(null, true)).toBe(true);
  });
});

describe("inviteMember", () => {
  it("bloquea invitar si quien invita no ha confirmado su email", async () => {
    m.userFindUnique.mockResolvedValueOnce({ emailVerified: null });
    expect(await inviteMember({ venueId: "v1", email: "a@b.com", role: "HOST", invitedById: "o" })).toMatchObject({
      ok: false,
      error: "EMAIL_NOT_VERIFIED",
    });
    expect(m.invitationCreate).not.toHaveBeenCalled();
    expect(m.sendAccountEmail).not.toHaveBeenCalled();
  });

  it("rechaza roles no asignables", async () => {
    expect(await inviteMember({ venueId: "v1", email: "a@b.com", role: "SUPER_ADMIN", invitedById: "o" })).toMatchObject({
      ok: false,
      error: "INVALID_ROLE",
    });
  });

  it("no invita a cuentas de comensal ni a quien ya es miembro", async () => {
    m.findUserByEmail.mockResolvedValueOnce({ id: "d", accountType: "DINER" });
    expect(await inviteMember({ venueId: "v1", email: "d@b.com", role: "HOST", invitedById: "o" })).toMatchObject({
      error: "DINER_ACCOUNT",
    });
    m.findUserByEmail.mockResolvedValueOnce({ id: "s", accountType: "STAFF" });
    m.membershipFindUnique.mockResolvedValueOnce({ id: "mem" });
    expect(await inviteMember({ venueId: "v1", email: "s@b.com", role: "HOST", invitedById: "o" })).toMatchObject({
      error: "ALREADY_MEMBER",
    });
  });

  it("revoca la invitación viva anterior, guarda el hash y envía el enlace", async () => {
    const res = await inviteMember({ venueId: "v1", email: " Nuevo@Rest.com ", role: "MANAGER", invitedById: "o" });
    expect(res).toMatchObject({ ok: true, emailSent: false });
    expect(m.invitationUpdateMany).toHaveBeenCalledWith({
      where: { venueId: "v1", email: "nuevo@rest.com", acceptedAt: null, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    const data = m.invitationCreate.mock.calls[0][0].data;
    const email = m.sendAccountEmail.mock.calls[0][0];
    const token = decodeURIComponent(email.link.split("/invite/")[1]);
    expect(data).toMatchObject({ email: "nuevo@rest.com", role: "MANAGER", tokenHash: hashToken(token) });
    expect(email.subject).toContain("Trattoria");
    expect(email.html).toContain("Encargado");
  });
});

describe("cambiar rol y quitar acceso", () => {
  it("no deja sin propietario al local", async () => {
    m.membershipFindFirst.mockResolvedValue({ id: "m1", userId: "u1", role: "OWNER" });
    m.membershipCount.mockResolvedValue(1);
    expect(await changeMemberRole({ venueId: "v1", membershipId: "m1", role: "HOST", actorUserId: "u1" })).toMatchObject({
      error: "LAST_OWNER",
    });
    expect(await removeMember({ venueId: "v1", membershipId: "m1", actorUserId: "u1" })).toMatchObject({
      error: "LAST_OWNER",
    });
    expect(m.membershipUpdate).not.toHaveBeenCalled();
    expect(m.membershipDelete).not.toHaveBeenCalled();
  });

  it("con otro propietario sí se puede", async () => {
    m.membershipFindFirst.mockResolvedValue({ id: "m1", userId: "u1", role: "OWNER" });
    m.membershipCount.mockResolvedValue(2);
    expect(await changeMemberRole({ venueId: "v1", membershipId: "m1", role: "HOST", actorUserId: "u2" })).toEqual({ ok: true });
    expect(await removeMember({ venueId: "v1", membershipId: "m1", actorUserId: "u2" })).toEqual({ ok: true });
  });

  it("solo actúa sobre miembros del mismo local", async () => {
    m.membershipFindFirst.mockResolvedValue(null);
    expect(await removeMember({ venueId: "v1", membershipId: "de-otro-local", actorUserId: "u" })).toMatchObject({
      error: "NOT_FOUND",
    });
    expect(m.membershipFindFirst).toHaveBeenCalledWith({ where: { id: "de-otro-local", venueId: "v1" } });
  });
});

describe("aceptar invitación", () => {
  const token = "x".repeat(43);

  it("con cuenta existente: exige el mismo email y cuenta de equipo", async () => {
    m.invitationFindUnique.mockResolvedValue(futureInvite());
    m.userFindUnique.mockResolvedValueOnce({ id: "u1", email: "otro@rest.com", accountType: "STAFF" });
    expect(await acceptInvitationForUser({ token, userId: "u1" })).toMatchObject({ error: "EMAIL_MISMATCH" });

    m.userFindUnique.mockResolvedValueOnce({ id: "u1", email: "Nuevo@rest.com", accountType: "DINER" });
    expect(await acceptInvitationForUser({ token, userId: "u1" })).toMatchObject({ error: "DINER_ACCOUNT" });

    m.userFindUnique.mockResolvedValueOnce({ id: "u1", email: "Nuevo@rest.com", accountType: "STAFF" });
    expect(await acceptInvitationForUser({ token, userId: "u1" })).toEqual({ ok: true, venueId: "v1" });
    expect(m.membershipUpsert).toHaveBeenCalledWith({
      where: { userId_venueId: { userId: "u1", venueId: "v1" } },
      create: { userId: "u1", venueId: "v1", role: "MANAGER" },
      update: {},
    });
  });

  it("invitaciones caducadas, anuladas o usadas no valen", async () => {
    for (const over of [
      { expiresAt: new Date(Date.now() - 1) },
      { revokedAt: new Date() },
      { acceptedAt: new Date() },
    ]) {
      m.invitationFindUnique.mockResolvedValueOnce(futureInvite(over));
      expect(await acceptInvitationForUser({ token, userId: "u1" })).toMatchObject({ ok: false, error: "INVALID" });
    }
    expect(m.membershipUpsert).not.toHaveBeenCalled();
  });

  it("cuenta nueva con contraseña: STAFF con el email de la invitación", async () => {
    m.invitationFindUnique.mockResolvedValue(futureInvite());
    m.userCreate.mockImplementation(async ({ data }) => ({ id: "u-new", ...data }));
    const res = await acceptInvitationWithPassword({ token, name: "Luis", password: "Turno-noche7" });
    expect(res).toEqual({ ok: true, venueId: "v1", email: "nuevo@rest.com" });
    expect(m.userCreate.mock.calls[0][0].data).toMatchObject({
      email: "nuevo@rest.com",
      accountType: "STAFF",
      emailVerified: expect.any(Date),
    });
  });

  it("si ya existe una cuenta con ese email, pide iniciar sesión", async () => {
    m.invitationFindUnique.mockResolvedValue(futureInvite());
    m.findUserByEmail.mockResolvedValue({ id: "u1" });
    expect(await acceptInvitationWithPassword({ token, name: "Luis", password: "Turno-noche7" })).toMatchObject({
      error: "USER_EXISTS",
    });
    expect(m.userCreate).not.toHaveBeenCalled();
  });

  it("si la invitación se consumió entre medias, deshace la cuenta creada", async () => {
    m.invitationFindUnique.mockResolvedValue(futureInvite());
    m.userCreate.mockResolvedValue({ id: "u-new", email: "nuevo@rest.com" });
    m.userDelete.mockResolvedValue({});
    m.invitationUpdateMany.mockResolvedValueOnce({ count: 0 });
    expect(await acceptInvitationWithPassword({ token, name: "Luis", password: "Turno-noche7" })).toMatchObject({
      ok: false,
    });
    expect(m.userDelete).toHaveBeenCalledWith({ where: { id: "u-new" } });
  });
});
