import { describe, expect, it } from "vitest";
import { defaultChoice, planMerge, type MergeableGuest } from "./merge";

const base: MergeableGuest = {
  id: "p",
  firstName: "Ana",
  lastName: "García",
  email: "ana@x.es",
  phone: null,
  company: null,
  preferredLanguage: "es",
  birthday: null,
  anniversary: null,
  notes: "Le gusta la terraza",
  allergies: "Gluten",
  isVip: false,
  preferences: { allergens: ["gluten"], highChair: false },
  lifetimeSpendCents: 10_000,
  marketingEmail: true,
  marketingSms: false,
  marketingWhatsapp: false,
  marketingConsentAt: new Date("2026-01-01T00:00:00Z"),
  marketingConsentSource: "BOOKING",
  createdAt: new Date("2025-05-01T00:00:00Z"),
};

const secondary: MergeableGuest = {
  ...base,
  id: "s",
  firstName: "Anna",
  email: "ana.garcia@gmail.com",
  phone: "+34600112233",
  company: "Acme",
  birthday: new Date("1990-04-12T00:00:00Z"),
  notes: "le gusta la terraza",
  allergies: "Marisco",
  isVip: true,
  preferences: { allergens: ["crustaceans"], highChair: true, preferredZone: "Terraza" },
  lifetimeSpendCents: 5_000,
  marketingEmail: false,
  marketingConsentAt: new Date("2026-06-01T00:00:00Z"),
  marketingConsentSource: "MANUAL",
  createdAt: new Date("2024-02-01T00:00:00Z"),
};

describe("planMerge", () => {
  it("por defecto conserva el principal y rellena huecos con el secundario", () => {
    expect(defaultChoice("phone", base, secondary)).toBe("secondary");
    expect(defaultChoice("email", base, secondary)).toBe("primary");
    const m = planMerge(base, secondary);
    expect(m).toMatchObject({
      firstName: "Ana",
      email: "ana@x.es",
      phone: "+34600112233",
      company: "Acme",
      notes: "Le gusta la terraza",
      allergies: "Gluten, Marisco",
      isVip: true,
      lifetimeSpendCents: 15_000,
      createdAt: secondary.createdAt,
    });
    expect(m.birthday).toEqual(secondary.birthday);
    expect(m.preferences.allergens).toEqual(["gluten", "crustaceans"]);
    expect(m.preferences.highChair).toBe(true);
    expect(m.preferences.preferredZone).toBe("Terraza");
  });

  it("respeta la elección de campo y el consentimiento más reciente", () => {
    const m = planMerge(base, secondary, { email: "secondary", firstName: "secondary" });
    expect(m.email).toBe("ana.garcia@gmail.com");
    expect(m.firstName).toBe("Anna");
    // El secundario cambió el consentimiento después: prevalece su decisión (baja de email).
    expect(m.marketingEmail).toBe(false);
    expect(m.marketingConsentSource).toBe("MANUAL");
  });

  it("no permite fusionar un cliente consigo mismo", () => {
    expect(() => planMerge(base, base)).toThrow();
  });
});
