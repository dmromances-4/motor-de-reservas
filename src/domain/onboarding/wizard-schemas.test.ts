import { describe, expect, it } from "vitest";
import { detailsSchema, parseFloorStep, rulesStepSchema, widgetStepSchema } from "./wizard-schemas";

const details = {
  name: "Casa Pepe",
  address: "Calle Mayor 1",
  city: "Madrid",
  postalCode: "28001",
  phone: "910000000",
  websiteUrl: "casapepe.es",
  description: "",
  cuisineTypes: ["SPANISH"],
  establishmentTypes: ["RESTAURANT"],
  averageTicketRange: "RANGE_15_30",
  coverImageUrl: "",
  galleryUrls: [],
  services: [{ name: "Comida", durationMinutes: 90, days: [{ dayOfWeek: 1, openTime: "13:00", closeTime: "16:00" }] }],
};

describe("esquemas del asistente", () => {
  it("normaliza la web y acepta datos correctos", () => {
    const r = detailsSchema.parse(details);
    expect(r.websiteUrl).toBe("https://casapepe.es");
    expect(r.description).toBeNull();
  });

  it("rechaza taxonomía desconocida y turnos incoherentes", () => {
    expect(detailsSchema.safeParse({ ...details, cuisineTypes: ["MARCIANA"] }).success).toBe(false);
    const bad = detailsSchema.safeParse({
      ...details,
      services: [{ name: "Cena", durationMinutes: 120, days: [{ dayOfWeek: 2, openTime: "23:00", closeTime: "20:00" }] }],
    });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.error.issues[0].message).toContain("Cena");
    expect(detailsSchema.safeParse({ ...details, services: [] }).success).toBe(false);
  });

  it("sala: modo mesas o aforo simple", () => {
    expect(parseFloorStep({ mode: "simple", totalCapacity: 40 })).toEqual({ mode: "simple", totalCapacity: 40 });
    expect(() => parseFloorStep({ mode: "tables", zoneName: "Sala", groups: [] })).toThrow();
    expect(parseFloorStep({ mode: "tables", zoneName: "Sala", groups: [{ count: 6, seats: 2 }] }).mode).toBe("tables");
  });

  it("reglas: la antelación mínima debe ser menor que la máxima", () => {
    const ok = {
      durationMinutes: 90,
      minAdvanceMinutes: 60,
      maxAdvanceDays: 30,
      maxOnlinePartySize: 8,
      requiresManualValidation: false,
    };
    expect(rulesStepSchema.safeParse(ok).success).toBe(true);
    expect(rulesStepSchema.safeParse({ ...ok, minAdvanceMinutes: 1440, maxAdvanceDays: 1 }).success).toBe(false);
  });

  it("widget: color hex y logo opcional", () => {
    expect(widgetStepSchema.parse({ primaryColor: "#2bb3a6", logoUrl: "" }).logoUrl).toBeNull();
    expect(widgetStepSchema.safeParse({ primaryColor: "rojo" }).success).toBe(false);
    expect(widgetStepSchema.safeParse({ primaryColor: "#111111", logoUrl: "javascript:alert(1)" }).success).toBe(false);
  });
});
