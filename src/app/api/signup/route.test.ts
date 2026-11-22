import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  userCreate: vi.fn(),
  sendVerificationEmail: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: m.userFindUnique, create: m.userCreate } },
}));
vi.mock("@/domain/auth/email-verification", () => ({ sendVerificationEmail: m.sendVerificationEmail }));
vi.mock("@/domain/venue/create-venue", () => ({
  resolveUniqueVenueSlug: vi.fn(async () => "can-puig"),
  buildVenueCreateInput: vi.fn((name: string, slug: string) => ({ name, slug })),
}));

import { POST } from "./route";
import { LEGAL_VERSION } from "@/content/legal/entity";
import { createOAuthIntent, readOAuthIntent } from "@/domain/auth/oauth-intent";
import { needsLegalAcceptance } from "@/domain/auth/legal-acceptance";
import { signupErrorMessage, signupStrings } from "@/content/signup";

const body = {
  name: "Marta Puig",
  email: "marta@canpuig.cat",
  password: "una-contrasenya-llarga",
  venueName: "Can Puig",
  acceptLegal: true,
};

function req(payload: unknown) {
  return new NextRequest("http://localhost/api/signup", {
    method: "POST",
    body: JSON.stringify(payload),
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  m.userFindUnique.mockResolvedValue(null);
  m.userCreate.mockImplementation(async ({ data }) => ({
    id: "u-1",
    email: data.email,
    memberships: [{ venue: { id: "v-1", slug: "can-puig" } }],
  }));
  m.sendVerificationEmail.mockResolvedValue(undefined);
});

describe("alta de restaurante: aceptación legal", () => {
  it("sin aceptar condiciones y contrato de encargo → 400 con field=acceptLegal y no crea nada", async () => {
    for (const acceptLegal of [undefined, false, "true"]) {
      const res = await POST(req({ ...body, acceptLegal }));
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ field: "acceptLegal" });
    }
    expect(m.userCreate).not.toHaveBeenCalled();
  });

  it("aceptando → guarda fecha y versión en el usuario", async () => {
    const res = await POST(req(body));
    expect(res.status).toBe(200);
    const data = m.userCreate.mock.calls[0][0].data;
    expect(data.legalAcceptedAt).toBeInstanceOf(Date);
    expect(data.legalVersion).toBe(LEGAL_VERSION);
    expect(data.accountType).toBe("STAFF");
  });

  it("email ya registrado → 409 con código traducible", async () => {
    m.userFindUnique.mockResolvedValue({ id: "otro" });
    const res = await POST(req(body));
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.code).toBe("EMAIL_TAKEN");
    expect(signupErrorMessage(signupStrings("ca"), { status: 409, ...json })).toMatch(/ja té un compte/);
  });

  it("los errores se traducen en ca / es / en", () => {
    expect(signupErrorMessage(signupStrings("ca"), { status: 400, field: "acceptLegal" })).toMatch(/encàrrec/);
    expect(signupErrorMessage(signupStrings("es"), { status: 400, field: "acceptLegal" })).toMatch(/encargo/);
    expect(signupErrorMessage(signupStrings("en"), { status: 400, field: "acceptLegal" })).toMatch(/processing/);
    expect(signupErrorMessage(signupStrings("en"), { status: 500 })).toMatch(/couldn't/);
  });

  it("la intención de Google conserva la aceptación firmada", () => {
    vi.stubEnv("AUTH_SECRET", "test-secret");
    expect(readOAuthIntent(createOAuthIntent({ zone: "staff", legalAccepted: true }))?.legalAccepted).toBe(true);
    expect(readOAuthIntent(createOAuthIntent({ zone: "staff" }))?.legalAccepted).toBeUndefined();
  });

  it("hay que volver a aceptar si cambia la versión", () => {
    expect(needsLegalAcceptance({ legalAcceptedAt: null, legalVersion: null })).toBe(true);
    expect(needsLegalAcceptance({ legalAcceptedAt: new Date(), legalVersion: "2000-01-01" })).toBe(true);
    expect(needsLegalAcceptance({ legalAcceptedAt: new Date(), legalVersion: LEGAL_VERSION })).toBe(false);
  });
});
