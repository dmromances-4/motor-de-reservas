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
    expect(parseGuestListParams({})).toEqual({ page: 1, pageSize: 20 });
  });

  it("acepta solo tamaños de página 10/20/50/100", () => {
    expect(parseGuestListParams({ size: "50" }).pageSize).toBe(50);
    expect(parseGuestListParams({ size: "1000" }).pageSize).toBe(20);
  });

  it("sanea página, búsqueda y filtros", () => {
    const p = parseGuestListParams({ page: "-3", q: "  ana ", tag: "t1", consent: "1" });
    expect(p).toMatchObject({ page: 1, q: "ana", tagIds: ["t1"], consent: "yes" });
  });

  it("lee filtros combinables, orden y descarta valores inválidos", () => {
    const p = parseGuestListParams({
      tag: ["t1", "t2,t3"],
      tagmode: "any",
      consent: "0",
      minv: "3",
      maxv: "abc",
      visited: "30",
      minns: "0",
      allergy: "gluten",
      vip: "1",
      sort: "visits",
    });
    expect(p).toMatchObject({
      tagIds: ["t1", "t2", "t3"],
      tagMode: "any",
      consent: "no",
      minVisits: 3,
      visitedWithinDays: 30,
      allergy: "gluten",
      vip: true,
      sort: "visits",
      dir: "desc",
    });
    expect(p.maxVisits).toBeUndefined();
    expect(p.minNoShows).toBeUndefined();
    expect(parseGuestListParams({ allergy: "chocolate" }).allergy).toBeUndefined();
    expect(parseGuestListParams({ sort: "hack" }).sort).toBeUndefined();
  });
});

describe("guestListQuery", () => {
  it("ida y vuelta: parse(query(p)) conserva los filtros", () => {
    const p = parseGuestListParams({ tag: ["a", "b"], tagmode: "any", minns: "2", inactive: "90", sort: "lastVisit", dir: "asc", page: "2" });
    const qs = new URLSearchParams(guestListQuery(p).slice(1));
    const raw: Record<string, string | string[]> = {};
    for (const k of new Set(qs.keys())) raw[k] = qs.getAll(k);
    expect(parseGuestListParams(raw)).toEqual(p);
  });

  it("serializa filtros omitiendo valores por defecto", () => {
    expect(guestListQuery({ q: "ana", tagIds: ["t1"], consent: "yes", page: 1, pageSize: 20 })).toBe(
      "?q=ana&tag=t1&consent=1",
    );
    expect(guestListQuery({ sort: "name", dir: "asc" })).toBe("?sort=name");
    expect(guestListQuery({ sort: "name", dir: "desc" })).toBe("?sort=name&dir=desc");
    expect(guestListQuery({ pageSize: 20 }, { page: 3, pageSize: 50 })).toBe("?size=50&page=3");
    expect(guestListQuery({})).toBe("");
  });
});

describe("buildGuestListWhere", () => {
  it("siempre acota al local", () => {
    expect(buildGuestListWhere("v1", {})).toEqual({ venueId: "v1" });
  });

  it("filtra por etiqueta y consentimiento", () => {
    const where = buildGuestListWhere("v1", { tagIds: ["t1"], consent: "yes" });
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

  it("combina etiquetas (todas o alguna), visitas, inactividad y no-shows", () => {
    const now = new Date("2026-11-21T12:00:00Z");
    const all = buildGuestListWhere("v1", { tagIds: ["a", "b"] }, now);
    expect(all.AND).toEqual([
      { tagAssignments: { some: { tagId: "a" } } },
      { tagAssignments: { some: { tagId: "b" } } },
    ]);
    const any = buildGuestListWhere("v1", { tagIds: ["a", "b"], tagMode: "any" }, now);
    expect(any.AND).toEqual([{ tagAssignments: { some: { tagId: { in: ["a", "b"] } } } }]);
    const w = buildGuestListWhere("v1", { minVisits: 2, maxVisits: 5, inactiveDays: 10, minNoShows: 1 }, now);
    expect(w.AND).toEqual([
      { visitCount: { gte: 2, lte: 5 } },
      { lastVisitAt: { lt: new Date("2026-11-11T12:00:00Z") } },
      { noShowCount: { gte: 1 } },
    ]);
  });

  it("filtro de alergias: alérgeno concreto o cualquiera (incluido texto libre)", () => {
    const one = buildGuestListWhere("v1", { allergy: "gluten" });
    expect(one.AND).toEqual([{ OR: [{ preferences: { path: ["allergens"], array_contains: ["gluten"] } }] }]);
    const any = buildGuestListWhere("v1", { allergy: "any" });
    const or = (any.AND as Array<{ OR: unknown[] }>)[0].OR;
    expect(or).toHaveLength(15);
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
