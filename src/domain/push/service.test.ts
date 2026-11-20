import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  pushSubscription: {
    findMany: vi.fn(),
    deleteMany: vi.fn(),
    updateMany: vi.fn(),
  },
  pushPreference: {
    findMany: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("web-push", () => ({ default: { sendNotification: vi.fn() } }));

import {
  MAX_CONSECUTIVE_FAILURES,
  isGoneError,
  notifyReservationEvent,
  selectRecipients,
  sendPushToVenue,
  type RecipientCandidate,
} from "./service";
import { DEFAULT_PUSH_PREFERENCES, type PushPayload } from "./events";

function candidate(
  id: string,
  overrides: Partial<RecipientCandidate> & {
    email?: string;
    isMember?: boolean;
    isSuperAdmin?: boolean;
  } = {},
): RecipientCandidate {
  const userId = overrides.userId ?? `user-${id}`;
  return {
    id,
    userId,
    endpoint: overrides.endpoint ?? `https://push.example.com/${id}`,
    p256dh: "p256dh",
    auth: "auth",
    failureCount: overrides.failureCount ?? 0,
    user: {
      id: userId,
      email: overrides.email ?? `${userId}@example.com`,
      isSuperAdmin: overrides.isSuperAdmin ?? false,
      memberships: overrides.isMember === false ? [] : [{ id: `m-${userId}` }],
    },
  };
}

const payload: PushPayload = {
  title: "t",
  body: "b",
  url: "/dashboard/reservations/r1",
  event: "NEW_RESERVATION",
};

function webPushError(statusCode: number) {
  return Object.assign(new Error(`HTTP ${statusCode}`), { statusCode });
}

describe("selectRecipients", () => {
  it("aplica las preferencias por usuario y usa los valores por defecto si no hay fila", () => {
    const subs = [candidate("a"), candidate("b"), candidate("c")];
    const prefs = new Map([
      ["user-a", { ...DEFAULT_PUSH_PREFERENCES, cancellation: false }],
      ["user-b", { ...DEFAULT_PUSH_PREFERENCES }],
    ]);

    const result = selectRecipients(subs, prefs, { event: "CANCELLATION" });
    expect(result.map((r) => r.id)).toEqual(["b", "c"]);

    const news = selectRecipients(subs, prefs, { event: "NEW_RESERVATION" });
    expect(news.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("filtra por cada tipo de evento según su preferencia", () => {
    const subs = [candidate("a")];
    const prefs = new Map([
      [
        "user-a",
        {
          newReservation: false,
          cancellation: true,
          pendingRequest: false,
          modification: true,
        },
      ],
    ]);
    expect(selectRecipients(subs, prefs, { event: "NEW_RESERVATION" })).toHaveLength(0);
    expect(selectRecipients(subs, prefs, { event: "PENDING_REQUEST" })).toHaveLength(0);
    expect(selectRecipients(subs, prefs, { event: "MODIFICATION" })).toHaveLength(1);
    expect(selectRecipients(subs, prefs, { event: "TEST" })).toHaveLength(1);
  });

  it("excluye al usuario que provocó el evento (por id o email, sin distinguir mayúsculas)", () => {
    const subs = [
      candidate("a", { email: "Encargado@Local.es" }),
      candidate("b"),
    ];
    expect(
      selectRecipients(subs, new Map(), {
        event: "MODIFICATION",
        excludeEmail: "encargado@local.es",
      }).map((r) => r.id),
    ).toEqual(["b"]);
    expect(
      selectRecipients(subs, new Map(), {
        event: "MODIFICATION",
        excludeUserId: "user-b",
      }).map((r) => r.id),
    ).toEqual(["a"]);
  });

  it("descarta usuarios sin acceso al local salvo superadmins", () => {
    const subs = [
      candidate("a", { isMember: false }),
      candidate("b", { isMember: false, isSuperAdmin: true }),
      candidate("c"),
    ];
    expect(
      selectRecipients(subs, new Map(), { event: "NEW_RESERVATION" }).map((r) => r.id),
    ).toEqual(["b", "c"]);
  });

  it("onlyUserId limita a un usuario (envío de prueba)", () => {
    const subs = [candidate("a"), candidate("b")];
    expect(
      selectRecipients(subs, new Map(), { event: "TEST", onlyUserId: "user-b" }).map(
        (r) => r.id,
      ),
    ).toEqual(["b"]);
  });
});

describe("isGoneError", () => {
  it("reconoce 404 y 410", () => {
    expect(isGoneError(webPushError(410))).toBe(true);
    expect(isGoneError(webPushError(404))).toBe(true);
    expect(isGoneError(webPushError(500))).toBe(false);
    expect(isGoneError(new Error("network"))).toBe(false);
  });
});

describe("sendPushToVenue", () => {
  const ENV = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.VAPID_PUBLIC_KEY = "pub";
    process.env.VAPID_PRIVATE_KEY = "priv";
    process.env.VAPID_SUBJECT = "mailto:test@example.com";
    prismaMock.pushPreference.findMany.mockResolvedValue([]);
    prismaMock.pushSubscription.deleteMany.mockResolvedValue({ count: 0 });
    prismaMock.pushSubscription.updateMany.mockResolvedValue({ count: 0 });
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ENV };
  });

  it("sin claves VAPID no hace nada", async () => {
    delete process.env.VAPID_PRIVATE_KEY;
    const sender = vi.fn();
    const result = await sendPushToVenue(
      { venueId: "v1", event: "NEW_RESERVATION", payload },
      sender,
    );
    expect(result.skipped).toBe(true);
    expect(sender).not.toHaveBeenCalled();
    expect(prismaMock.pushSubscription.findMany).not.toHaveBeenCalled();
  });

  it("envía solo a los destinatarios según preferencias", async () => {
    prismaMock.pushSubscription.findMany.mockResolvedValue([
      candidate("a"),
      candidate("b"),
    ]);
    prismaMock.pushPreference.findMany.mockResolvedValue([
      {
        userId: "user-a",
        ...DEFAULT_PUSH_PREFERENCES,
        newReservation: false,
      },
    ]);
    const sender = vi.fn().mockResolvedValue({ statusCode: 201 });

    const result = await sendPushToVenue(
      { venueId: "v1", event: "NEW_RESERVATION", payload },
      sender,
    );

    expect(sender).toHaveBeenCalledTimes(1);
    expect(sender.mock.calls[0][0].endpoint).toBe("https://push.example.com/b");
    expect(JSON.parse(sender.mock.calls[0][1])).toEqual(payload);
    expect(result).toMatchObject({ sent: 1, removed: 0, failed: 0 });
    expect(prismaMock.pushSubscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["b"] } },
        data: expect.objectContaining({ failureCount: 0 }),
      }),
    );
  });

  it("borra las suscripciones caducadas (410/404) por endpoint", async () => {
    prismaMock.pushSubscription.findMany.mockResolvedValue([
      candidate("ok"),
      candidate("gone", { endpoint: "https://push.example.com/gone" }),
      candidate("missing", { endpoint: "https://push.example.com/missing" }),
    ]);
    const sender = vi.fn(async (sub: { endpoint: string }) => {
      if (sub.endpoint.endsWith("/gone")) throw webPushError(410);
      if (sub.endpoint.endsWith("/missing")) throw webPushError(404);
      return { statusCode: 201 };
    });

    const result = await sendPushToVenue(
      { venueId: "v1", event: "NEW_RESERVATION", payload },
      sender,
    );

    expect(result).toMatchObject({ sent: 1, removed: 2, failed: 0 });
    expect(prismaMock.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: {
        endpoint: {
          in: [
            "https://push.example.com/gone",
            "https://push.example.com/missing",
          ],
        },
      },
    });
  });

  it("en otros errores incrementa el contador y descarta tras demasiados fallos", async () => {
    prismaMock.pushSubscription.findMany.mockResolvedValue([
      candidate("flaky", { failureCount: 0 }),
      candidate("dead", { failureCount: MAX_CONSECUTIVE_FAILURES - 1 }),
    ]);
    const sender = vi.fn().mockRejectedValue(webPushError(500));

    const result = await sendPushToVenue(
      { venueId: "v1", event: "NEW_RESERVATION", payload },
      sender,
    );

    expect(result).toMatchObject({ sent: 0, removed: 0, failed: 2 });
    expect(prismaMock.pushSubscription.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["flaky"] } },
      data: { failureCount: { increment: 1 } },
    });
    expect(prismaMock.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["dead"] } },
    });
  });
});

describe("notifyReservationEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.VAPID_PUBLIC_KEY = "pub";
    process.env.VAPID_PRIVATE_KEY = "priv";
    process.env.VAPID_SUBJECT = "mailto:test@example.com";
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("nunca lanza aunque falle la base de datos", async () => {
    prismaMock.pushSubscription.findMany.mockRejectedValue(new Error("db down"));
    await expect(
      notifyReservationEvent("NEW_RESERVATION", {
        id: "r1",
        venueId: "v1",
        dateTime: new Date("2026-11-21T20:00:00Z"),
        partySize: 4,
        source: "WIDGET",
        guest: { firstName: "Ana", lastName: "García" },
        venue: { name: "La Trattoria", timezone: "Europe/Madrid" },
      }),
    ).resolves.toBeNull();
  });
});
