import { describe, expect, it } from "vitest";
import type { PlacesApiPlace } from "@/lib/google-places";
import { parseAutocompleteResponse } from "@/lib/google-places";
import taberna from "./__fixtures__/places/taberna-tapas.json";
import sushi from "./__fixtures__/places/sushi-continuo.json";
import cafe from "./__fixtures__/places/cafe-24h.json";
import cocteleria from "./__fixtures__/places/cocteleria-madrugada.json";
import sinHorarios from "./__fixtures__/places/sin-horarios.json";
import autocomplete from "./__fixtures__/places/autocomplete.json";
import {
  mapCuisineTypes,
  mapEstablishmentTypes,
  mapPlaceToVenueProfile,
  mapTicketRange,
} from "./google-place-mapping";
import { DEFAULT_SERVICE_PROPOSALS } from "./opening-hours";
import { TAXONOMY_IDS } from "./taxonomy";

const place = (json: unknown) => json as PlacesApiPlace;

describe("mapPlaceToVenueProfile — taberna con turnos partidos", () => {
  const profile = mapPlaceToVenueProfile(place(taberna));

  it("importa los datos de contacto y ubicación", () => {
    expect(profile).toMatchObject({
      placeId: "ChIJTabernaTapas00001",
      name: "Taberna El Rincón",
      city: "Madrid",
      postalCode: "28005",
      neighborhood: "Centro",
      phone: "913 65 32 52",
      website: "https://www.tabernaelrincon.es/",
      latitude: 40.4119,
      longitude: -3.7088,
      rating: 4.5,
      reviewCount: 2318,
      description: "Taberna castiza con tapas clásicas y vermut de grifo.",
      permanentlyClosed: false,
    });
  });

  it("mapea categorías a la taxonomía propia", () => {
    expect(profile.establishmentTypes).toEqual(["TAPAS_BAR", "RESTAURANT"]);
    expect(profile.cuisineTypes).toEqual(["SPANISH"]);
    expect(profile.venueFeatures).toEqual(["OUTDOOR_TERRACE"]);
    expect(profile.preferenceTags).toEqual(["vegetarian", "kids_welcome"]);
    for (const id of profile.establishmentTypes) {
      expect(TAXONOMY_IDS.establishmentTypes.has(id)).toBe(true);
    }
    for (const id of profile.cuisineTypes) {
      expect(TAXONOMY_IDS.cuisineTypes.has(id)).toBe(true);
    }
    for (const id of profile.preferenceTags) {
      expect(TAXONOMY_IDS.preferenceTags.has(id)).toBe(true);
    }
  });

  it("usa priceRange (20–30 €) para el ticket medio", () => {
    expect(profile.averageTicketRange).toBe("RANGE_15_30");
  });

  it("guarda solo nombres de foto válidos, nunca URLs con clave", () => {
    expect(profile.photoNames).toEqual([
      "places/ChIJTabernaTapas00001/photos/AelY_CtPhotoOne001",
      "places/ChIJTabernaTapas00001/photos/AelY_CtPhotoTwo002",
    ]);
    expect(profile.photoAttributions).toEqual(["Taberna El Rincón", "Lucía G."]);
    expect(JSON.stringify(profile)).not.toContain("key=");
  });

  it("propone Comida y Cena a partir de regularOpeningHours", () => {
    expect(profile.servicesFromGoogle).toBe(true);
    const [comida, cena] = profile.services;
    expect(comida.name).toBe("Comida");
    expect(comida.days).toEqual(
      [0, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, openTime: "13:00", closeTime: "16:30" })),
    );
    expect(cena.name).toBe("Cena");
    expect(cena.days).toEqual([
      { dayOfWeek: 2, openTime: "20:00", closeTime: "23:30" },
      { dayOfWeek: 3, openTime: "20:00", closeTime: "23:30" },
      { dayOfWeek: 4, openTime: "20:00", closeTime: "23:30" },
      // Cierre a medianoche (día siguiente 0:00) → último minuto del día.
      { dayOfWeek: 5, openTime: "20:00", closeTime: "23:59" },
      { dayOfWeek: 6, openTime: "20:00", closeTime: "23:59" },
    ]);
    expect(profile.weekdayText[0]).toBe("lunes: Cerrado");
  });
});

describe("mapPlaceToVenueProfile — otros casos reales", () => {
  it("sushi con horario continuo: divide en Comida/Cena a las 17:00", () => {
    const profile = mapPlaceToVenueProfile(place(sushi));
    expect(profile.establishmentTypes).toEqual(["RESTAURANT"]);
    expect(profile.cuisineTypes).toEqual(["JAPANESE"]);
    expect(profile.averageTicketRange).toBe("RANGE_30_50");
    expect(profile.neighborhood).toBe("L'Eixample");
    expect(profile.phone).toBe("+34 934 87 12 34");
    const [comida, cena] = profile.services;
    expect(comida.days.find((d) => d.dayOfWeek === 1)).toEqual({
      dayOfWeek: 1,
      openTime: "12:30",
      closeTime: "17:00",
    });
    // Domingo 12:30–17:30: solo 30 min después de las 17 → todo es comida.
    expect(comida.days.find((d) => d.dayOfWeek === 0)).toEqual({
      dayOfWeek: 0,
      openTime: "12:30",
      closeTime: "17:30",
    });
    expect(cena.days.map((d) => d.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(cena.days[0]).toEqual({ dayOfWeek: 1, openTime: "17:00", closeTime: "23:00" });
  });

  it("café 24 h: recorta a 07:00–23:59 todos los días", () => {
    const profile = mapPlaceToVenueProfile(place(cafe));
    expect(profile.establishmentTypes).toEqual(["CAFE"]);
    expect(profile.averageTicketRange).toBe("LT_15");
    const [comida, cena] = profile.services;
    expect(comida.days).toHaveLength(7);
    expect(comida.days[0]).toEqual({ dayOfWeek: 0, openTime: "07:00", closeTime: "17:00" });
    expect(cena.days[6]).toEqual({ dayOfWeek: 6, openTime: "17:00", closeTime: "23:59" });
  });

  it("coctelería de madrugada: solo Cena y web peligrosa descartada", () => {
    const profile = mapPlaceToVenueProfile(place(cocteleria));
    expect(profile.establishmentTypes).toEqual(["COCKTAIL_BAR"]);
    expect(profile.website).toBeNull();
    expect(profile.services).toHaveLength(1);
    expect(profile.services[0]).toMatchObject({
      name: "Cena",
      days: [4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, openTime: "18:00", closeTime: "23:59" })),
    });
  });

  it("sin horarios ni fotos: propuesta por defecto y aviso de cierre", () => {
    const profile = mapPlaceToVenueProfile(place(sinHorarios));
    expect(profile.servicesFromGoogle).toBe(false);
    expect(profile.services).toEqual(DEFAULT_SERVICE_PROPOSALS);
    expect(profile.photoNames).toEqual([]);
    expect(profile.averageTicketRange).toBeNull();
    expect(profile.permanentlyClosed).toBe(true);
    expect(profile.city).toBeNull();
  });
});

describe("mapeos sueltos", () => {
  it("un bar genérico es gastrobar; con cocina española, bar de tapas", () => {
    expect(mapEstablishmentTypes(["bar"])).toEqual(["GASTROBAR"]);
    expect(mapEstablishmentTypes(["bar", "spanish_restaurant"])).toEqual([
      "TAPAS_BAR",
      "RESTAURANT",
    ]);
    expect(mapEstablishmentTypes([])).toEqual(["RESTAURANT"]);
  });

  it("deduplica cocinas", () => {
    expect(mapCuisineTypes(["pizza_restaurant", "italian_restaurant"])).toEqual(["ITALIAN"]);
  });

  it("priceLevel cuando no hay priceRange", () => {
    expect(mapTicketRange({ priceLevel: "PRICE_LEVEL_VERY_EXPENSIVE" })).toBe("GT_50");
    expect(mapTicketRange({ priceLevel: "PRICE_LEVEL_UNSPECIFIED" })).toBeNull();
    expect(mapTicketRange({ priceRange: { startPrice: { units: "60" } } })).toBe("GT_50");
  });
});

describe("parseAutocompleteResponse", () => {
  it("devuelve solo predicciones de lugar", () => {
    expect(parseAutocompleteResponse(autocomplete)).toEqual([
      {
        placeId: "ChIJTabernaTapas00001",
        mainText: "Taberna El Rincón",
        secondaryText: "Calle de la Cava Baja, Madrid, España",
        types: ["tapas_restaurant", "restaurant", "food", "establishment"],
      },
      {
        placeId: "ChIJOtraTaberna0000006",
        mainText: "Taberna La Concha, Madrid",
        secondaryText: "",
        types: ["bar"],
      },
    ]);
  });

  it("tolera respuestas vacías o rotas", () => {
    expect(parseAutocompleteResponse(null)).toEqual([]);
    expect(parseAutocompleteResponse({})).toEqual([]);
    expect(parseAutocompleteResponse({ suggestions: [null, 3] })).toEqual([]);
  });
});
