import { describe, expect, it } from "vitest";
import {
  aggregateReservationCounts,
  buildGuestListWhere,
  guestListQuery,
  parseGuestListParams,
  totalPages,
} from "./guest-list";
import { canReceiveCampaign, consentChangeData, hasMarketingConsent } from "./consent";
import { renameTagInFilters } from "./tag-service";

describe("parseGuestListParams", () => {
  it("aplica valores por defecto", () => {
    expect(parseGuestListParams({})).toEqual({
      q: undefined,
      tagId: undefined,
      consentOnly: false,
      page: 1,
      pageSize: 20,
    });
  });

  it("acepta solo tamaños de página 10/20/50/100", () => {
    expect(parseGuestListParams({ size: "50" }).pageSize).toBe(50);
    expect(parseGuestListParams({ size: "1000" }).pageSize).toBe(20);
  });

  it("sanea página, búsqueda y filtros", () => {
    const p = parseGuestListParams({ page: "-3", q: "  ana ", tag: "t1", consent: "1" });
    expect(p).toMatchObject({ page: 1, q: "ana", tagId: "t1", consentOnly: true });
  });
});

describe("guestListQuery", () => {
  it("serializa filtros omitiendo valores por defecto", () => {
    expect(guestListQuery({ q: "ana", tagId: "t1", consentOnly: true, page: 1, pageSize: 20 })).toBe(
      "?q=ana&tag=t1&consent=1",
    );
    expect(guestListQuery({ pageSize: 20 }, { page: 3, pageSize: 50 })).toBe("?size=50&page=3");
    expect(guestListQuery({})).toBe("");
  });
});

describe("buildGuestListWhere", () => {
  it("siempre acota al local", () => {
    expect(buildGuestListWhere("v1", {})).toEqual({ venueId: "v1" });
  });

  it("filtra por etiqueta y consentimiento", () => {
    const where = buildGuestListWhere("v1", { tagId: "t1", consentOnly: true });
    expect(where).toEqual({
      venueId: "v1",
      AND: [
        { tagAssignments: { some: { tagId: "t1" } } },
        {
          OR: [{ marketingEmail: true }, { marketingSms: true }, { marketingWhatsapp: true }],
        },
      ],
    });
  });

  it("busca en nombre, apellidos, email, empresa y teléfono (también solo dígitos)", () => {
    const where = buildGuestListWhere("v1", { q: "600 11" });
    const or = (where.AND as Array<{ OR: unknown[] }>)[0].OR;
    expect(or).toHaveLength(6);
    expect(or).toContainEqual({ phone: { contains: "60011" } });
  });
});

describe("totalPages", () => {
  it("calcula páginas con mínimo 1", () => {
    expect(totalPages(0, 20)).toBe(1);
    expect(totalPages(41, 20)).toBe(3);
  });
});

describe("aggregateReservationCounts", () => {
  it("cuenta reservas no canceladas y no shows", () => {
    const map = aggregateReservationCounts([
      { guestId: "a", status: "COMPLETED", _count: { _all: 3 } },
      { guestId: "a", status: "NO_SHOW", _count: { _all: 2 } },
      { guestId: "a", status: "CANCELLED", _count: { _all: 4 } },
      { guestId: "b", status: "PENDING", _count: { _all: 1 } },
    ]);
    expect(map.get("a")).toEqual({ reservations: 5, noShows: 2 });
    expect(map.get("b")).toEqual({ reservations: 1, noShows: 0 });
  });
});

describe("consentimiento", () => {
  const none = { marketingEmail: false, marketingSms: false, marketingWhatsapp: false };

  it("hasMarketingConsent si algún canal está aceptado", () => {
    expect(hasMarketingConsent(none)).toBe(false);
    expect(hasMarketingConsent({ ...none, marketingSms: true })).toBe(true);
  });

  it("canReceiveCampaign exige consentimiento del canal y dato de contacto", () => {
    const g = { ...none, marketingEmail: true, email: "a@b.es", phone: null };
    expect(canReceiveCampaign(g, "EMAIL")).toBe(true);
    expect(canReceiveCampaign(g, "SMS")).toBe(false);
    expect(canReceiveCampaign({ ...g, email: null }, "EMAIL")).toBe(false);
    expect(canReceiveCampaign({ ...g, marketingWhatsapp: true, phone: "+34600" }, "WHATSAPP")).toBe(true);
  });

  it("consentChangeData sella fecha y origen solo si cambia", () => {
    const now = new Date("2026-11-20T10:00:00Z");
    expect(consentChangeData(none, { marketingEmail: false }, "MANUAL", now)).toEqual({});
    expect(consentChangeData(none, { marketingEmail: true }, "IMPORT", now)).toEqual({
      marketingEmail: true,
      marketingSms: false,
      marketingWhatsapp: false,
      marketingConsentAt: now,
      marketingConsentSource: "IMPORT",
    });
    expect(consentChangeData(null, {}, "MANUAL", now)).toEqual({});
  });
});

describe("renameTagInFilters", () => {
  it("renombra la etiqueta en los filtros de segmento sin distinguir mayúsculas", () => {
    expect(renameTagInFilters({ tags: ["VIP", "otro"], minVisits: 1 }, "vip", "Premium")).toEqual({
      tags: ["Premium", "otro"],
      minVisits: 1,
    });
  });
  it("devuelve null si el segmento no usa la etiqueta", () => {
    expect(renameTagInFilters({ tags: ["otro"] }, "vip", "x")).toBeNull();
    expect(renameTagInFilters({}, "vip", "x")).toBeNull();
  });
});
