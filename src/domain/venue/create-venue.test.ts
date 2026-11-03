import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    venue: { findUnique: vi.fn() },
    membership: { create: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  buildVenueCreateInput,
  createVenueForUser,
  slugifyVenueName,
} from "./create-venue";

const user = (over: Record<string, unknown> = {}) =>
  ({
    id: "u1",
    accountType: "STAFF",
    isSuperAdmin: false,
    _count: { memberships: 0 },
    ...over,
  }) as never;

describe("slugifyVenueName", () => {
  it("strips accents and symbols", () => {
    expect(slugifyVenueName("Bar Peñón & Cía.")).toBe("bar-penon-cia");
  });
});

describe("buildVenueCreateInput", () => {
  it("creates organization and default services", () => {
    const input = buildVenueCreateInput("Casa Pepe", "casa-pepe");
    expect(input.name).toBe("Casa Pepe");
    expect(input.slug).toBe("casa-pepe");
    expect(input.organization).toEqual({ create: { name: "Casa Pepe" } });
    const services = (input.services as { create: { name: string }[] }).create;
    expect(services.map((s) => s.name)).toEqual(["Comida", "Cena"]);
  });
});

describe("createVenueForUser", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates an OWNER membership with a new venue", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(user());
    vi.mocked(prisma.venue.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.membership.create).mockResolvedValue({
      venue: { id: "v1", name: "Casa Pepe", slug: "casa-pepe" },
    } as never);

    const r = await createVenueForUser({ userId: "u1", venueName: "Casa Pepe" });

    expect(r).toEqual({
      ok: true,
      venue: { id: "v1", name: "Casa Pepe", slug: "casa-pepe" },
    });
    const arg = vi.mocked(prisma.membership.create).mock.calls[0][0] as {
      data: { role: string; user: unknown; venue: { create: { slug: string } } };
    };
    expect(arg.data.role).toBe("OWNER");
    expect(arg.data.user).toEqual({ connect: { id: "u1" } });
    expect(arg.data.venue.create.slug).toBe("casa-pepe");
  });

  it("de-duplicates a taken slug", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(user({ isSuperAdmin: true }));
    vi.mocked(prisma.venue.findUnique).mockResolvedValue({ id: "other" } as never);
    vi.mocked(prisma.membership.create).mockResolvedValue({
      venue: { id: "v2", name: "Casa Pepe", slug: "x" },
    } as never);

    await createVenueForUser({ userId: "u1", venueName: "Casa Pepe" });
    const arg = vi.mocked(prisma.membership.create).mock.calls[0][0] as {
      data: { venue: { create: { slug: string } } };
    };
    expect(arg.data.venue.create.slug).toMatch(/^casa-pepe-[a-z0-9]+$/);
  });

  it("rejects users that already have a venue", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(
      user({ _count: { memberships: 1 } }),
    );
    expect(
      await createVenueForUser({ userId: "u1", venueName: "Casa Pepe" }),
    ).toEqual({ ok: false, error: "ALREADY_HAS_VENUE" });
    expect(prisma.membership.create).not.toHaveBeenCalled();
  });

  it("rejects diner accounts", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(
      user({ accountType: "DINER" }),
    );
    expect(
      await createVenueForUser({ userId: "u1", venueName: "Casa Pepe" }),
    ).toEqual({ ok: false, error: "NOT_STAFF" });
  });
});
