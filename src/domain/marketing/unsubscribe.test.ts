import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  guestFindFirst: vi.fn(),
  guestUpdate: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { guest: { findFirst: m.guestFindFirst, update: m.guestUpdate } },
}));

import {
  buildUnsubscribeUrl,
  createUnsubscribeToken,
  listUnsubscribeHeaders,
  unsubscribeGuest,
  verifyUnsubscribeToken,
} from "./unsubscribe";

const SECRET = "secreto-de-prueba";

beforeEach(() => {
  vi.clearAllMocks();
  process.env.AUTH_SECRET = SECRET;
  delete process.env.RESERVATION_LINK_SECRET;
  m.guestUpdate.mockResolvedValue({});
});

describe("token de baja", () => {
  const target = { guestId: "g1", venueId: "v1", channel: "EMAIL" as const };

  it("firma cliente + local + canal y se verifica", () => {
    const token = createUnsubscribeToken(target, SECRET);
    expect(verifyUnsubscribeToken(token, SECRET)).toEqual(target);
  });

  it("rechaza tokens manipulados (otro cliente, otro local, otro canal) o de otro secreto", () => {
    const token = createUnsubscribeToken(target, SECRET);
    const [, , , sig] = token.split(".");
    expect(verifyUnsubscribeToken(`g2.v1.e.${sig}`, SECRET)).toBeNull();
    expect(verifyUnsubscribeToken(`g1.v2.e.${sig}`, SECRET)).toBeNull();
    expect(verifyUnsubscribeToken(`g1.v1.s.${sig}`, SECRET)).toBeNull();
    expect(verifyUnsubscribeToken(token, "otro")).toBeNull();
    expect(verifyUnsubscribeToken("basura", SECRET)).toBeNull();
    expect(verifyUnsubscribeToken(undefined, SECRET)).toBeNull();
  });

  it("URLs de la página y cabeceras de baja en un clic", () => {
    const token = createUnsubscribeToken(target, SECRET);
    expect(buildUnsubscribeUrl(token, "https://app.example.com/")).toBe(
      `https://app.example.com/baja/${encodeURIComponent(token)}`,
    );
    expect(listUnsubscribeHeaders(token, "https://app.example.com")).toEqual({
      "List-Unsubscribe": `<https://app.example.com/api/unsubscribe?token=${encodeURIComponent(token)}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });
});

describe("unsubscribeGuest", () => {
  const guest = (over: Record<string, unknown> = {}) => ({
    id: "g1",
    marketingEmail: true,
    marketingSms: true,
    marketingWhatsapp: false,
    venue: { name: "Trattoria" },
    ...over,
  });

  it("pone marketingEmail=false, sella origen GUEST y deja el evento en la ficha", async () => {
    m.guestFindFirst.mockResolvedValue(guest());
    const token = createUnsubscribeToken({ guestId: "g1", venueId: "v1", channel: "EMAIL" });
    const res = await unsubscribeGuest({ token, via: "page" });
    expect(res).toEqual({ ok: true, venueName: "Trattoria", channels: ["EMAIL"], changed: true });
    expect(m.guestFindFirst.mock.calls[0][0].where).toEqual({ id: "g1", venueId: "v1" });
    const data = m.guestUpdate.mock.calls[0][0].data;
    expect(data).toMatchObject({
      marketingEmail: false,
      marketingSms: true,
      marketingConsentSource: "GUEST",
      marketingConsentAt: expect.any(Date),
    });
    expect(data.events.create[0]).toMatchObject({
      type: "CONSENT_CHANGED",
      data: { marketingEmail: false, marketingSms: true, source: "GUEST", changed: ["marketingEmail"] },
    });
  });

  it("baja de todos los canales", async () => {
    m.guestFindFirst.mockResolvedValue(guest());
    const token = createUnsubscribeToken({ guestId: "g1", venueId: "v1", channel: "SMS" });
    await unsubscribeGuest({ token, allChannels: true, via: "page" });
    expect(m.guestUpdate.mock.calls[0][0].data).toMatchObject({
      marketingEmail: false,
      marketingSms: false,
      marketingWhatsapp: false,
    });
  });

  it("es idempotente: si ya estaba de baja no crea otro evento", async () => {
    m.guestFindFirst.mockResolvedValue(guest({ marketingEmail: false }));
    const token = createUnsubscribeToken({ guestId: "g1", venueId: "v1", channel: "EMAIL" });
    expect(await unsubscribeGuest({ token, via: "one-click" })).toMatchObject({ ok: true, changed: false });
    expect(m.guestUpdate).not.toHaveBeenCalled();
  });

  it("enlace inválido o de un cliente que no es de ese local", async () => {
    expect(await unsubscribeGuest({ token: "x.y.e.zzz", via: "page" })).toEqual({ ok: false, error: "INVALID_TOKEN" });
    m.guestFindFirst.mockResolvedValue(null);
    const token = createUnsubscribeToken({ guestId: "g1", venueId: "otro", channel: "EMAIL" });
    expect(await unsubscribeGuest({ token, via: "page" })).toEqual({ ok: false, error: "INVALID_TOKEN" });
    expect(m.guestUpdate).not.toHaveBeenCalled();
  });
});
