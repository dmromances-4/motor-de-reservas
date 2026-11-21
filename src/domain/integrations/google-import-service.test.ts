import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import taberna from "@/domain/venue/__fixtures__/places/taberna-tapas.json";
import type { PlacesApiPlace } from "@/lib/google-places";
import { mapPlaceToVenueProfile } from "@/domain/venue/google-place-mapping";
import { venueDataFromProfile } from "./google-import-service";

const profile = mapPlaceToVenueProfile(taberna as PlacesApiPlace);

describe("venueDataFromProfile", () => {
  it("alta nueva: vuelca ficha, taxonomía, precio y valoración de Google", () => {
    const data = venueDataFromProfile(profile);
    expect(data).toMatchObject({
      googlePlaceId: "ChIJTabernaTapas00001",
      name: "Taberna El Rincón",
      city: "Madrid",
      postalCode: "28005",
      phone: "913 65 32 52",
      websiteUrl: "https://www.tabernaelrincon.es/",
      averageRating: 4.5,
      reviewCount: 2318,
      averageTicketRange: "RANGE_15_30",
    });
    expect(data.cuisineTypes).toContain("SPANISH");
    expect(data.establishmentTypes).toContain("TAPAS_BAR");
    // Nunca se guardan URLs de fotos de Google en la ficha.
    expect(JSON.stringify(data)).not.toContain("photos/");
  });

  it("resincronizar respeta lo que el local ya había rellenado", () => {
    const data = venueDataFromProfile(profile, {
      phone: "600 111 222",
      websiteUrl: "",
      cuisineTypes: ["ITALIAN"],
      description: null,
    });
    expect(data.name).toBeUndefined();
    expect(data.phone).toBeUndefined();
    expect(data.cuisineTypes).toBeUndefined();
    expect(data.websiteUrl).toBe("https://www.tabernaelrincon.es/");
    // La valoración siempre se actualiza.
    expect(data.averageRating).toBe(4.5);
  });
});

describe("fetchImportedProfile sin clave", () => {
  const prev = process.env.GOOGLE_MAPS_API_KEY;
  beforeEach(() => {
    delete process.env.GOOGLE_MAPS_API_KEY;
  });
  afterEach(() => {
    if (prev !== undefined) process.env.GOOGLE_MAPS_API_KEY = prev;
  });

  it("devuelve null sin llamar a Google", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { fetchImportedProfile } = await import("./google-import-service");
    expect(await fetchImportedProfile("ChIJTabernaTapas00001")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
