import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  accountFindUnique: vi.fn(),
  loadSessionUser: vi.fn(),
  findUserByEmail: vi.fn(),
  resolveGoogleSignIn: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { account: { findUnique: mocks.accountFindUnique } },
}));
vi.mock("@/domain/auth/session-user", () => ({
  loadSessionUser: mocks.loadSessionUser,
  findUserByEmail: mocks.findUserByEmail,
}));
vi.mock("@/domain/auth/google-signin", () => ({
  resolveGoogleSignIn: mocks.resolveGoogleSignIn,
}));

import { encode } from "next-auth/jwt";
import bcrypt from "bcryptjs";
import {
  RateLimitedSignin,
  SESSION_REFRESH_MS,
  authorizeCredentials,
  buildProviders,
  isGoogleAuthEnabled,
  jwtCallback,
  sessionUserIdFromCookies,
  signInCallback,
} from "./auth-config";
import { createOAuthIntent } from "@/domain/auth/oauth-intent";

const SECRET = "test-secret-para-auth-config-0123456789";
process.env.AUTH_SECRET = SECRET;

const INTENT = "mr_oauth_intent";

function cookieJar(values: Record<string, string | undefined> = {}) {
  const store = { ...values };
  return {
    store,
    get: (name: string) => store[name],
    delete: vi.fn((name: string) => {
      delete store[name];
    }),
  };
}

const googleAccount = {
  provider: "google",
  type: "oidc" as const,
  providerAccountId: "g-123",
};

const dbUser = (over: Partial<Record<string, unknown>> = {}) => ({
  id: "u1",
  email: "ana@example.com",
  name: "Ana",
  image: null,
  accountType: "STAFF",
  loyaltyPoints: 0,
  referralCode: null,
  isSuperAdmin: false,
  passwordChangedAt: null,
  memberships: [{ venueId: "v1", role: "OWNER", venueName: "Trattoria", venueSlug: "trattoria" }],
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Google habilitado según variables de entorno (botón visible/oculto)", () => {
  it("solo con ID y secreto", () => {
    expect(isGoogleAuthEnabled({})).toBe(false);
    expect(isGoogleAuthEnabled({ AUTH_GOOGLE_ID: "x" })).toBe(false);
    expect(isGoogleAuthEnabled({ AUTH_GOOGLE_ID: " ", AUTH_GOOGLE_SECRET: "y" })).toBe(false);
    expect(isGoogleAuthEnabled({ AUTH_GOOGLE_ID: "x", AUTH_GOOGLE_SECRET: "y" })).toBe(true);
  });

  it("el proveedor de Google (y por tanto /api/auth/providers y el botón) solo existe si hay credenciales", () => {
    const ids = (env: Record<string, string>) =>
      buildProviders(env).map((p) => (typeof p === "function" ? p({}).id : p.id));
    expect(ids({})).toEqual(["credentials"]);
    expect(ids({ AUTH_GOOGLE_ID: "x", AUTH_GOOGLE_SECRET: "y" })).toEqual(["credentials", "google"]);
  });
});

describe("signInCallback", () => {
  it("credenciales: no interviene", async () => {
    const res = await signInCallback(
      { user: { id: "u1" }, account: { provider: "credentials", type: "credentials", providerAccountId: "u1" } },
      cookieJar(),
      INTENT,
    );
    expect(res).toBe(true);
    expect(mocks.resolveGoogleSignIn).not.toHaveBeenCalled();
  });

  it("Google: pasa el email verificado y la zona de la cookie, y fija el id de nuestra base", async () => {
    mocks.resolveGoogleSignIn.mockResolvedValue({ ok: true, userId: "db-7", created: true, linked: false });
    const jar = cookieJar({ [INTENT]: createOAuthIntent({ zone: "diner", callbackUrl: "/account" }) });
    const user: { id?: string; email?: string } = { id: "google-sub", email: "ana@gmail.com" };
    const res = await signInCallback(
      {
        user,
        account: googleAccount,
        profile: { email: "Ana@Gmail.com", email_verified: true, name: "Ana", picture: "p.png" },
      },
      jar,
      INTENT,
    );
    expect(res).toBe(true);
    expect(user.id).toBe("db-7");
    expect(jar.delete).toHaveBeenCalledWith(INTENT);
    const [profile, intent] = mocks.resolveGoogleSignIn.mock.calls[0];
    expect(profile).toMatchObject({ providerAccountId: "g-123", email: "Ana@Gmail.com", emailVerified: true });
    expect(intent).toMatchObject({ zone: "diner", callbackUrl: "/account" });
  });

  it("Google sin email_verified se marca como no verificado", async () => {
    mocks.resolveGoogleSignIn.mockResolvedValue({ ok: false, error: "google_unverified" });
    const res = await signInCallback(
      { user: {}, account: googleAccount, profile: { email: "x@y.com" } },
      cookieJar(),
      INTENT,
    );
    expect(mocks.resolveGoogleSignIn.mock.calls[0][0].emailVerified).toBe(false);
    // Sin cookie de intención: zona staff por defecto.
    expect(res).toBe("/login?error=google_unverified");
  });

  it("error en zona comensal vuelve a /account/login; con invitación vuelve a la invitación", async () => {
    mocks.resolveGoogleSignIn.mockResolvedValue({ ok: false, error: "google_unverified" });
    const diner = cookieJar({ [INTENT]: createOAuthIntent({ zone: "diner" }) });
    expect(await signInCallback({ user: {}, account: googleAccount, profile: {} }, diner, INTENT)).toBe(
      "/account/login?error=google_unverified",
    );

    mocks.resolveGoogleSignIn.mockResolvedValue({ ok: false, error: "invite_email_mismatch" });
    const invite = cookieJar({ [INTENT]: createOAuthIntent({ zone: "staff", inviteToken: "tok/en" }) });
    expect(await signInCallback({ user: {}, account: googleAccount, profile: {} }, invite, INTENT)).toBe(
      "/invite/tok%2Fen?error=invite_email_mismatch",
    );
  });

  it("una cookie de intención manipulada se ignora (zona staff)", async () => {
    mocks.resolveGoogleSignIn.mockResolvedValue({ ok: true, userId: "u1", created: false, linked: false });
    // Firma de una intención "staff" con el contenido cambiado a "diner".
    const [payload, sig] = createOAuthIntent({ zone: "staff" }).split(".");
    const tampered = { ...JSON.parse(Buffer.from(payload, "base64url").toString()), zone: "diner" };
    const forged = `${Buffer.from(JSON.stringify(tampered)).toString("base64url")}.${sig}`;
    await signInCallback({ user: {}, account: googleAccount, profile: {} }, cookieJar({ [INTENT]: forged }), INTENT);
    expect(mocks.resolveGoogleSignIn.mock.calls[0][1]).toBeNull();
  });

  it("vincular desde la cuenta exige que la sesión abierta sea del mismo usuario", async () => {
    const intent = createOAuthIntent({ zone: "staff", callbackUrl: "/dashboard/account", linkUserId: "u1" });
    const otherSession = await encode({
      token: { sub: "u2", id: "u2" },
      secret: SECRET,
      salt: "authjs.session-token",
    });
    const res = await signInCallback(
      { user: {}, account: googleAccount, profile: {} },
      cookieJar({ [INTENT]: intent, "authjs.session-token": otherSession }),
      INTENT,
    );
    expect(res).toBe("/dashboard/account?google=link_session");
    expect(mocks.resolveGoogleSignIn).not.toHaveBeenCalled();

    mocks.resolveGoogleSignIn.mockResolvedValue({ ok: true, userId: "u1", created: false, linked: true });
    const ownSession = await encode({
      token: { sub: "u1", id: "u1" },
      secret: SECRET,
      salt: "__Secure-authjs.session-token",
    });
    const ok = await signInCallback(
      { user: {}, account: googleAccount, profile: {} },
      cookieJar({ [INTENT]: intent, "__Secure-authjs.session-token": ownSession }),
      INTENT,
    );
    expect(ok).toBe(true);
  });

  it("error al vincular vuelve a la página de la cuenta", async () => {
    mocks.resolveGoogleSignIn.mockResolvedValue({ ok: false, error: "google_in_use" });
    const intent = createOAuthIntent({ zone: "diner", callbackUrl: "/account?x=1", linkUserId: "u1" });
    const session = await encode({ token: { sub: "u1" }, secret: SECRET, salt: "authjs.session-token" });
    const res = await signInCallback(
      { user: {}, account: googleAccount, profile: {} },
      cookieJar({ [INTENT]: intent, "authjs.session-token": session }),
      INTENT,
    );
    expect(res).toBe("/account?google=google_in_use");
  });
});

describe("sessionUserIdFromCookies", () => {
  it("devuelve null sin cookie o con cookie inválida", async () => {
    expect(await sessionUserIdFromCookies(() => undefined, SECRET)).toBeNull();
    expect(await sessionUserIdFromCookies(() => "basura", SECRET)).toBeNull();
  });
});

describe("jwtCallback", () => {
  it("login con Google: carga el usuario de la cuenta vinculada y conserva los campos de sesión", async () => {
    mocks.accountFindUnique.mockResolvedValue({ userId: "u1" });
    mocks.loadSessionUser.mockResolvedValue(dbUser());
    const token = await jwtCallback(
      { token: { sub: "google-sub" }, user: { id: "google-sub" }, account: googleAccount, trigger: "signIn" },
      1_000,
    );
    expect(mocks.accountFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { provider_providerAccountId: { provider: "google", providerAccountId: "g-123" } },
      }),
    );
    expect(token).toMatchObject({
      id: "u1",
      sub: "u1",
      accountType: "STAFF",
      isSuperAdmin: false,
      memberships: [{ venueId: "v1", role: "OWNER", venueName: "Trattoria", venueSlug: "trattoria" }],
      authAt: 1_000,
      refreshedAt: 1_000,
    });
  });

  it("login con Google sin cuenta vinculada: sin sesión", async () => {
    mocks.accountFindUnique.mockResolvedValue(null);
    expect(await jwtCallback({ token: {}, user: { id: "x" }, account: googleAccount })).toBeNull();
  });

  it("login con credenciales usa el id devuelto por authorize", async () => {
    mocks.loadSessionUser.mockResolvedValue(dbUser({ accountType: "DINER", memberships: [] }));
    const token = await jwtCallback({
      token: {},
      user: { id: "u1" },
      account: { provider: "credentials", type: "credentials", providerAccountId: "u1" },
    });
    expect(mocks.accountFindUnique).not.toHaveBeenCalled();
    expect(token).toMatchObject({ id: "u1", accountType: "DINER" });
  });

  it("no recarga mientras el token es reciente y recarga cuando caduca", async () => {
    const t = { id: "u1", sub: "u1", authAt: 0, refreshedAt: 10_000, memberships: [] };
    expect(await jwtCallback({ token: { ...t } }, 10_000 + SESSION_REFRESH_MS - 1)).toMatchObject(t);
    expect(mocks.loadSessionUser).not.toHaveBeenCalled();

    mocks.loadSessionUser.mockResolvedValue(dbUser({ memberships: [] }));
    const refreshed = await jwtCallback({ token: { ...t } }, 10_000 + SESSION_REFRESH_MS + 1);
    expect(mocks.loadSessionUser).toHaveBeenCalledWith("u1");
    expect(refreshed).toMatchObject({ memberships: [], refreshedAt: 10_000 + SESSION_REFRESH_MS + 1 });
  });

  it("cierra la sesión si el usuario ya no existe o la contraseña cambió después del login", async () => {
    mocks.loadSessionUser.mockResolvedValueOnce(null);
    expect(await jwtCallback({ token: { id: "u1" } })).toBeNull();

    mocks.loadSessionUser.mockResolvedValue(dbUser({ passwordChangedAt: new Date(50_000) }));
    expect(await jwtCallback({ token: { id: "u1", authAt: 10_000 } }, 100_000)).toBeNull();
    // Sesión iniciada después del cambio: sigue viva.
    expect(await jwtCallback({ token: { id: "u1", authAt: 60_000 } }, 100_000)).not.toBeNull();
  });

  it("quien cambia su propia contraseña (update reauth) conserva su sesión", async () => {
    mocks.loadSessionUser.mockResolvedValue(dbUser({ passwordChangedAt: new Date(99_500) }));
    const token = await jwtCallback(
      { token: { id: "u1", authAt: 10_000, refreshedAt: 99_000 }, trigger: "update", session: { reauth: true } },
      100_000,
    );
    expect(token).toMatchObject({ authAt: 100_000 });
  });
});

describe("authorizeCredentials", () => {
  const headers = (ip: string) => new Headers({ "cf-connecting-ip": ip });

  it("valida la contraseña y no distingue email inexistente de contraseña errónea", async () => {
    const passwordHash = await bcrypt.hash("Secreta123", 4);
    mocks.findUserByEmail.mockImplementation(async (email: string) =>
      email === "ana@example.com" ? { id: "u1", email, name: "Ana", passwordHash } : null,
    );
    expect(await authorizeCredentials({ email: "Ana@Example.com", password: "Secreta123" }, { headers: headers("1.1.1.1") })).toEqual({
      id: "u1",
      email: "ana@example.com",
      name: "Ana",
    });
    expect(await authorizeCredentials({ email: "ana@example.com", password: "mala" }, { headers: headers("1.1.1.1") })).toBeNull();
    expect(await authorizeCredentials({ email: "nadie@example.com", password: "x" }, { headers: headers("1.1.1.1") })).toBeNull();
  });

  it("cuenta solo-Google (sin contraseña) no entra por credenciales", async () => {
    mocks.findUserByEmail.mockResolvedValue({ id: "u9", email: "g@example.com", name: "G", passwordHash: null });
    expect(await authorizeCredentials({ email: "g@example.com", password: "loquesea1" }, { headers: headers("2.2.2.2") })).toBeNull();
  });

  it("limita los intentos por email aunque cambie la IP", async () => {
    mocks.findUserByEmail.mockResolvedValue(null);
    const attempt = (i: number) =>
      authorizeCredentials({ email: "objetivo@example.com", password: "x" }, { headers: headers(`10.0.0.${i}`) });
    for (let i = 0; i < 8; i++) expect(await attempt(i)).toBeNull();
    await expect(attempt(99)).rejects.toBeInstanceOf(RateLimitedSignin);
  });

  it("limita los intentos por IP aunque cambie el email", async () => {
    mocks.findUserByEmail.mockResolvedValue(null);
    const attempt = (i: number) =>
      authorizeCredentials({ email: `u${i}@example.com`, password: "x" }, { headers: headers("9.9.9.9") });
    for (let i = 0; i < 20; i++) expect(await attempt(i)).toBeNull();
    await expect(attempt(100)).rejects.toMatchObject({ code: "rate_limited" });
  });
});
