import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  accountFindUnique: vi.fn(),
  accountCreate: vi.fn(),
  userFindUnique: vi.fn(),
  userCreate: vi.fn(),
  userUpdate: vi.fn(),
  userDelete: vi.fn(),
  findUserByEmail: vi.fn(),
  awardSignupBonus: vi.fn(),
  findInvitationByToken: vi.fn(),
  acceptInvitationForUser: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    account: { findUnique: m.accountFindUnique, create: m.accountCreate },
    user: { findUnique: m.userFindUnique, create: m.userCreate, update: m.userUpdate, delete: m.userDelete },
  },
}));
vi.mock("./session-user", () => ({ findUserByEmail: m.findUserByEmail }));
vi.mock("@/domain/marketplace/loyalty-service", () => ({ awardSignupBonus: m.awardSignupBonus }));
vi.mock("@/domain/team/team-service", () => ({
  findInvitationByToken: m.findInvitationByToken,
  acceptInvitationForUser: m.acceptInvitationForUser,
}));

import { resolveGoogleSignIn, type GoogleProfileInput } from "./google-signin";

const profile = (over: Partial<GoogleProfileInput> = {}): GoogleProfileInput => ({
  providerAccountId: "g-1",
  email: "Ana@Gmail.com",
  emailVerified: true,
  name: "Ana López",
  image: "https://lh3/p.png",
  ...over,
});

const now = Date.now();
const intent = (over: Record<string, unknown> = {}) => ({
  zone: "staff" as const,
  callbackUrl: "/dashboard",
  exp: now + 60_000,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.accountFindUnique.mockResolvedValue(null);
  m.findUserByEmail.mockResolvedValue(null);
  m.userCreate.mockImplementation(async ({ data }) => ({ id: "new-1", ...data }));
  m.awardSignupBonus.mockResolvedValue(undefined);
  m.userDelete.mockResolvedValue({});
});

describe("resolveGoogleSignIn", () => {
  it("rechaza emails no verificados por Google sin tocar la base", async () => {
    const res = await resolveGoogleSignIn(profile({ emailVerified: false }), intent());
    expect(res).toEqual({ ok: false, error: "google_unverified" });
    expect(m.findUserByEmail).not.toHaveBeenCalled();
    expect(m.userCreate).not.toHaveBeenCalled();
  });

  it("cuenta de Google ya vinculada: entra con ese usuario", async () => {
    m.accountFindUnique.mockResolvedValue({ userId: "u-exist" });
    const res = await resolveGoogleSignIn(profile(), intent());
    expect(res).toEqual({ ok: true, userId: "u-exist", created: false, linked: false });
    expect(m.userCreate).not.toHaveBeenCalled();
    expect(m.accountCreate).not.toHaveBeenCalled();
  });

  it("usuario con contraseña y email sin verificar: vincula sin duplicar, verifica el email y anula la contraseña previa", async () => {
    m.findUserByEmail.mockResolvedValue({ id: "u-pw", email: "ana@gmail.com", emailVerified: null });
    const res = await resolveGoogleSignIn(profile(), intent({ zone: "diner" }));
    expect(res).toEqual({ ok: true, userId: "u-pw", created: false, linked: true });
    expect(m.findUserByEmail).toHaveBeenCalledWith("ana@gmail.com");
    expect(m.accountCreate).toHaveBeenCalledWith({
      data: { userId: "u-pw", type: "oidc", provider: "google", providerAccountId: "g-1", email: "ana@gmail.com" },
    });
    // Quien registró la cuenta con ese email (quizá ajeno) pierde el acceso
    // por contraseña y sus sesiones abiertas caducan.
    expect(m.userUpdate).toHaveBeenCalledWith({
      where: { id: "u-pw" },
      data: { emailVerified: expect.any(Date), passwordHash: null, passwordChangedAt: expect.any(Date) },
    });
    expect(m.userCreate).not.toHaveBeenCalled();
  });

  it("usuario con email ya verificado: vincula sin tocar su contraseña", async () => {
    m.findUserByEmail.mockResolvedValue({ id: "u-ver", email: "ana@gmail.com", emailVerified: new Date("2026-01-01") });
    const res = await resolveGoogleSignIn(profile(), intent({ zone: "staff" }));
    expect(res).toEqual({ ok: true, userId: "u-ver", created: false, linked: true });
    expect(m.accountCreate).toHaveBeenCalled();
    expect(m.userUpdate).not.toHaveBeenCalled();
  });

  it("usuario nuevo desde la zona de comensal → DINER con bono de alta", async () => {
    const res = await resolveGoogleSignIn(profile(), intent({ zone: "diner" }));
    expect(res).toMatchObject({ ok: true, created: true });
    const data = m.userCreate.mock.calls[0][0].data;
    expect(data).toMatchObject({
      email: "ana@gmail.com",
      name: "Ana López",
      passwordHash: null,
      accountType: "DINER",
      accounts: { create: { provider: "google", providerAccountId: "g-1" } },
    });
    expect(data.referralCode).toMatch(/^REF-/);
    expect(m.awardSignupBonus).toHaveBeenCalledWith("new-1");
  });

  it("usuario nuevo desde la zona staff → STAFF sin local (va al onboarding)", async () => {
    const res = await resolveGoogleSignIn(profile({ name: null }), intent({ zone: "staff" }));
    expect(res).toMatchObject({ ok: true, created: true });
    const data = m.userCreate.mock.calls[0][0].data;
    expect(data).toMatchObject({ accountType: "STAFF", referralCode: null, name: "ana" });
    expect(data.memberships).toBeUndefined();
    expect(m.awardSignupBonus).not.toHaveBeenCalled();
  });

  it("alta de restaurante con la casilla de condiciones marcada → guarda la aceptación", async () => {
    await resolveGoogleSignIn(profile(), intent({ zone: "staff", legalAccepted: true }));
    const data = m.userCreate.mock.calls[0][0].data;
    expect(data.legalAcceptedAt).toBeInstanceOf(Date);
    expect(data.legalVersion).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("sin la casilla (Google desde /login) no se registra aceptación", async () => {
    await resolveGoogleSignIn(profile(), intent({ zone: "staff" }));
    expect(m.userCreate.mock.calls[0][0].data.legalAcceptedAt).toBeUndefined();
  });

  it("un comensal nunca guarda aceptación de condiciones de restaurante", async () => {
    await resolveGoogleSignIn(profile(), intent({ zone: "diner", legalAccepted: true }));
    expect(m.userCreate.mock.calls[0][0].data.legalAcceptedAt).toBeUndefined();
  });

  it("sin cookie de intención se trata como zona staff", async () => {
    await resolveGoogleSignIn(profile(), null);
    expect(m.userCreate.mock.calls[0][0].data.accountType).toBe("STAFF");
  });

  describe("invitación de equipo", () => {
    it("invitación inválida: no crea nada", async () => {
      m.findInvitationByToken.mockResolvedValue({ ok: false, reason: "EXPIRED" });
      const res = await resolveGoogleSignIn(profile(), intent({ inviteToken: "t".repeat(40), zone: "diner" }));
      expect(res).toEqual({ ok: false, error: "invite_invalid" });
      expect(m.userCreate).not.toHaveBeenCalled();
    });

    it("persona nueva: crea STAFF (aunque venga de zona comensal) y acepta la invitación", async () => {
      m.findInvitationByToken.mockResolvedValue({ ok: true, invitation: { email: "ana@gmail.com" } });
      m.acceptInvitationForUser.mockResolvedValue({ ok: true, venueId: "v1" });
      const res = await resolveGoogleSignIn(profile(), intent({ inviteToken: "tok", zone: "diner" }));
      expect(res).toMatchObject({ ok: true, userId: "new-1", created: true });
      expect(m.userCreate.mock.calls[0][0].data.accountType).toBe("STAFF");
      expect(m.acceptInvitationForUser).toHaveBeenCalledWith({ token: "tok", userId: "new-1" });
    });

    it("Google de otro email: rechaza y deshace la cuenta recién creada", async () => {
      m.findInvitationByToken.mockResolvedValue({ ok: true, invitation: { email: "otra@restaurante.com" } });
      m.acceptInvitationForUser.mockResolvedValue({ ok: false, error: "EMAIL_MISMATCH", message: "" });
      const res = await resolveGoogleSignIn(profile(), intent({ inviteToken: "tok" }));
      expect(res).toEqual({ ok: false, error: "invite_email_mismatch" });
      expect(m.userDelete).toHaveBeenCalledWith({ where: { id: "new-1" } });
    });

    it("usuario existente: vincula y acepta sin borrar nada si falla", async () => {
      m.findUserByEmail.mockResolvedValue({ id: "u-pw", emailVerified: new Date() });
      m.findInvitationByToken.mockResolvedValue({ ok: true, invitation: { email: "ana@gmail.com" } });
      m.acceptInvitationForUser.mockResolvedValue({ ok: false, error: "DINER_ACCOUNT", message: "" });
      const res = await resolveGoogleSignIn(profile(), intent({ inviteToken: "tok" }));
      expect(res).toEqual({ ok: false, error: "invite_diner" });
      expect(m.userDelete).not.toHaveBeenCalled();
    });
  });

  describe("vincular desde la cuenta", () => {
    const linkIntent = intent({ linkUserId: "u-me", callbackUrl: "/dashboard/account" });

    it("vincula al usuario con sesión", async () => {
      m.userFindUnique.mockResolvedValue({ id: "u-me", accounts: [] });
      m.findUserByEmail.mockResolvedValue({ id: "u-me" });
      const res = await resolveGoogleSignIn(profile(), linkIntent);
      expect(res).toEqual({ ok: true, userId: "u-me", created: false, linked: true });
      expect(m.accountCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: "u-me" }) });
    });

    it("permite un Gmail distinto del email de la cuenta si nadie más lo usa", async () => {
      m.userFindUnique.mockResolvedValue({ id: "u-me", accounts: [] });
      m.findUserByEmail.mockResolvedValue(null);
      expect(await resolveGoogleSignIn(profile(), linkIntent)).toMatchObject({ ok: true, linked: true });
    });

    it("ese Google ya pertenece a otro usuario", async () => {
      m.accountFindUnique.mockResolvedValue({ userId: "u-otro" });
      expect(await resolveGoogleSignIn(profile(), linkIntent)).toEqual({ ok: false, error: "google_in_use" });
    });

    it("el Gmail es el email de otra cuenta", async () => {
      m.userFindUnique.mockResolvedValue({ id: "u-me", accounts: [] });
      m.findUserByEmail.mockResolvedValue({ id: "u-otro" });
      expect(await resolveGoogleSignIn(profile(), linkIntent)).toEqual({ ok: false, error: "google_in_use" });
      expect(m.accountCreate).not.toHaveBeenCalled();
    });

    it("ya tiene otra cuenta de Google vinculada", async () => {
      m.userFindUnique.mockResolvedValue({ id: "u-me", accounts: [{ id: "a1" }] });
      expect(await resolveGoogleSignIn(profile(), linkIntent)).toEqual({
        ok: false,
        error: "google_already_linked",
      });
    });
  });
});
