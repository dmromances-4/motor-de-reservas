import { describe, expect, it } from "vitest";
import { languageAlternates, localePath, toSiteLocale } from "./site";

describe("rutas por idioma de la web pública", () => {
  it("catalán sin prefijo, castellano e inglés con prefijo", () => {
    expect(localePath("ca")).toBe("/");
    expect(localePath("es")).toBe("/es");
    expect(localePath("en", "/condicions")).toBe("/en/condicions");
    expect(localePath("ca", "avis-legal")).toBe("/avis-legal");
  });

  it("hreflang de los tres idiomas y x-default", () => {
    expect(languageAlternates("/privacidad")).toEqual({
      ca: "/privacidad",
      es: "/es/privacidad",
      en: "/en/privacidad",
      "x-default": "/privacidad",
    });
  });

  it("idioma desconocido → catalán", () => {
    expect(toSiteLocale("fr")).toBe("ca");
    expect(toSiteLocale("es")).toBe("es");
  });
});
