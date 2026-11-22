import { describe, expect, it } from "vitest";
import { LEGAL_PAGES, SITE_LOCALES } from "@/lib/i18n/site";
import { fillLegalText, getLegalDoc, legalVars } from ".";
import { legalHasPending } from "./entity";

describe("textos legales", () => {
  it("existen los cuatro textos en los tres idiomas, sin variables sin resolver", () => {
    for (const lang of SITE_LOCALES) {
      const vars = legalVars(lang, { venue: "Can Puig", venueDetails: "" });
      for (const page of LEGAL_PAGES) {
        for (const venue of [false, true]) {
          const doc = getLegalDoc(lang, page, { venue });
          expect(doc.sections.length).toBeGreaterThan(0);
          const all = JSON.stringify(doc);
          expect(fillLegalText(all, vars)).not.toMatch(/\{\{\w+\}\}/);
        }
      }
    }
  });

  it("los datos que faltan salen como [PENDENT: …] y el email es el público", () => {
    const vars = legalVars("es");
    expect(vars.email).toBe("hola@taulaplena.com");
    expect(legalHasPending()).toBe(true);
    expect(vars.nif).toMatch(/^\[PENDENT: /);
    expect(legalHasPending({ holder: "X", nif: "B1", address: "A", registry: "R", jurisdiction: "J", hosting: "H" })).toBe(false);
  });
});
