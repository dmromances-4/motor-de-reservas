import { describe, expect, it } from "vitest";
import {
  daysToAnniversary,
  guestAlerts,
  guestPreferencesSchema,
  hasAnyPreference,
  parsePreferences,
} from "./preferences";

describe("preferencias", () => {
  it("filtra claves desconocidas y duplicadas", () => {
    const p = guestPreferencesSchema.parse({
      allergens: ["gluten", "gluten", "chocolate"],
      diets: ["vegan"],
      preferredZone: "  ",
    });
    expect(p.allergens).toEqual(["gluten"]);
    expect(p.diets).toEqual(["vegan"]);
    expect(p.preferredZone).toBeNull();
    expect(hasAnyPreference(p)).toBe(true);
  });

  it("tolera datos corruptos", () => {
    expect(hasAnyPreference(parsePreferences("basura"))).toBe(false);
    expect(hasAnyPreference(parsePreferences({ allergens: 3 }))).toBe(false);
  });
});

describe("daysToAnniversary", () => {
  it("cubre el cambio de año", () => {
    const ref = new Date("2026-12-30T10:00:00Z");
    expect(daysToAnniversary(new Date("1990-01-02T00:00:00Z"), ref)).toBe(3);
    expect(daysToAnniversary(new Date("1990-12-28T00:00:00Z"), ref)).toBe(-2);
  });
});

describe("guestAlerts", () => {
  it("prioriza alergias y añade dieta, trona, zona, VIP, cumpleaños y no-shows", () => {
    const at = new Date("2026-04-10T20:00:00Z");
    const alerts = guestAlerts(
      {
        preferences: {
          allergens: ["gluten", "nuts"],
          diets: ["vegetarian"],
          highChair: true,
          preferredZone: "Terraza",
        },
        allergies: "kiwi",
        autoVip: true,
        birthday: new Date("1985-04-12T00:00:00Z"),
        noShowCount: 3,
        pinnedNotes: ["Siempre pide la mesa 4"],
      },
      at,
    );
    expect(alerts[0]).toEqual({
      kind: "allergy",
      level: "danger",
      label: "Alergia: Gluten, Frutos de cáscara, kiwi",
    });
    expect(alerts.map((a) => a.kind)).toEqual([
      "allergy",
      "diet",
      "highChair",
      "seating",
      "vip",
      "birthday",
      "noShow",
      "pinnedNote",
    ]);
    expect(alerts.find((a) => a.kind === "birthday")?.label).toBe("Cumpleaños en 2 días");
  });

  it("sin datos no hay avisos y el cumpleaños lejano no avisa", () => {
    expect(guestAlerts({ preferences: null })).toEqual([]);
    expect(
      guestAlerts({ preferences: null, birthday: new Date("1985-08-01") }, new Date("2026-04-10")),
    ).toEqual([]);
  });
});
