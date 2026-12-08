import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SITE_LOCALES } from "@/lib/i18n/site";
import {
  HELP_CATEGORY_IDS,
  HELP_GUIDE_IDS,
  findHelpGuideBySlug,
  getHelpPack,
  guideTexts,
  helpAlternates,
  helpPath,
  helpSearchIndex,
  normalizeForSearch,
  resolveHelpHref,
} from ".";

const LINK_RE = /\[([^\]]+)\]\(([^)]+)\)/g;

function linksOf(text: string): string[] {
  return [...text.matchAll(LINK_RE)].map((m) => m[2]);
}

describe("centro de ayuda", () => {
  it("los tres idiomas tienen las mismas guías, secciones y categorías", () => {
    const ref = getHelpPack("es");
    for (const lang of SITE_LOCALES) {
      const pack = getHelpPack(lang);
      expect(pack.guides.map((g) => g.id)).toEqual([...HELP_GUIDE_IDS]);
      expect(pack.chrome.categories.map((c) => c.id)).toEqual([...HELP_CATEGORY_IDS]);
      for (const guide of pack.guides) {
        const base = ref.guides.find((g) => g.id === guide.id)!;
        expect(guide.sections.map((s) => s.id), `${lang}/${guide.id}`).toEqual(base.sections.map((s) => s.id));
        expect(guide.category).toBe(base.category);
        expect(guide.roles).toEqual(base.roles);
        expect(guide.related).toEqual(base.related);
        expect(guide.sections.length).toBeGreaterThan(0);
        expect(guide.tips.length).toBeGreaterThan(0);
      }
    }
  });

  it("cada categoría tiene al menos una guía y los slugs son únicos y limpios", () => {
    for (const lang of SITE_LOCALES) {
      const { guides } = getHelpPack(lang);
      const slugs = guides.map((g) => g.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
      for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      for (const c of HELP_CATEGORY_IDS) expect(guides.some((g) => g.category === c)).toBe(true);
      for (const g of guides) expect(findHelpGuideBySlug(lang, g.slug)?.id).toBe(g.id);
    }
  });

  it("no quedan enlaces internos rotos entre guías ni hacia el panel", () => {
    const dashboardDir = path.resolve(__dirname, "../../app/(app)");
    for (const lang of SITE_LOCALES) {
      for (const guide of getHelpPack(lang).guides) {
        for (const rel of guide.related) {
          expect(HELP_GUIDE_IDS, `${lang}/${guide.id} → ${rel}`).toContain(rel);
          expect(rel).not.toBe(guide.id);
        }
        for (const text of guideTexts(guide)) {
          for (const href of linksOf(text)) {
            const where = `${lang}/${guide.id}: ${href}`;
            if (href.startsWith("guide:")) {
              expect(resolveHelpHref(lang, href), where).not.toBeNull();
            } else if (href.startsWith("/")) {
              // Solo se enlaza al panel; las guías se enlazan con guide:<id>.
              expect(href, where).toMatch(/^\/dashboard(\/|$)/);
              const route = href.split(/[?#]/)[0];
              expect(existsSync(path.join(dashboardDir, route, "page.tsx")), where).toBe(true);
            } else {
              expect(href, where).toMatch(/^(mailto:|https:\/\/)/);
            }
          }
          // Negritas sin cerrar.
          expect((text.match(/\*\*/g) ?? []).length % 2, `${lang}/${guide.id}: ${text}`).toBe(0);
        }
      }
    }
  });

  it("rutas por idioma, hreflang y buscador", () => {
    expect(helpPath("ca")).toBe("/ajuda");
    expect(helpPath("es", "widget")).toBe("/es/ayuda/widget");
    expect(helpPath("en", "floor-plan", "walk-in")).toBe("/en/help/floor-plan#walk-in");
    expect(helpAlternates("schedules")).toEqual({
      ca: "/ajuda/horaris-torns-excepcions",
      es: "/es/ayuda/horarios-turnos-excepciones",
      en: "/en/help/opening-hours-services-exceptions",
      "x-default": "/ajuda/horaris-torns-excepcions",
    });
    const index = helpSearchIndex("es");
    const q = normalizeForSearch("alergias");
    expect(index.filter((e) => e.haystack.includes(q)).map((e) => e.id)).toContain("guests");
    expect(normalizeForSearch("Ñoño Àvila")).toBe("nono avila");
  });
});
