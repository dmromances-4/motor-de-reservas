import { describe, expect, it } from "vitest";
import {
  buildEmbedSnippets,
  contrastRatio,
  contrastWarnings,
  googleFontHref,
  pickLanguage,
  resolveWidgetConfig,
  widgetSettingsSchema,
} from "./config";
import { widgetStrings } from "./i18n";

const venue = { primaryColor: "#123456", logoUrl: null, language: "es" };

describe("resolveWidgetConfig", () => {
  it("sin configuración guardada usa los valores por defecto", () => {
    const c = resolveWidgetConfig(venue, null);
    expect(c.primaryColor).toBe("#123456");
    expect(c.fontFamily).toBe("system");
    expect(c.askAllergies).toBe(true);
    expect(c.phoneRequired).toBe(false);
  });
  it("respeta lo guardado y descarta valores corruptos", () => {
    const c = resolveWidgetConfig(venue, {
      textColor: "rojo",
      fontFamily: "comic-sans",
      phoneRequired: true,
      borderRadius: 99,
      defaultLanguage: "en",
    });
    expect(c.textColor).toBe("#1f2937");
    expect(c.fontFamily).toBe("system");
    expect(c.phoneRequired).toBe(true);
    expect(c.borderRadius).toBe(12);
    expect(c.defaultLanguage).toBe("en");
  });
});

describe("pickLanguage", () => {
  it("acepta ?lang= válido aunque venga con región", () => {
    expect(pickLanguage("ca-ES", "es")).toBe("ca");
  });
  it("ignora idiomas no soportados", () => {
    expect(pickLanguage("de", "es")).toBe("es");
    expect(pickLanguage(null, "en")).toBe("en");
  });
});

describe("widgetSettingsSchema", () => {
  const base = {
    primaryColor: "#000000",
    buttonTextColor: "#ffffff",
    backgroundColor: "#ffffff",
    textColor: "#111111",
    borderRadius: 8,
    fontFamily: "inter",
    defaultLanguage: "es",
    phoneRequired: true,
    askAllergies: true,
    askOccasion: true,
    askNotes: false,
    askPromoCode: false,
  };
  it("valida una configuración correcta", () => {
    expect(widgetSettingsSchema.safeParse(base).success).toBe(true);
  });
  it("rechaza colores mal formados y logos con esquema raro", () => {
    expect(widgetSettingsSchema.safeParse({ ...base, primaryColor: "red" }).success).toBe(false);
    expect(widgetSettingsSchema.safeParse({ ...base, logoUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(widgetSettingsSchema.safeParse({ ...base, logoUrl: "/api/uploads/x.png" }).success).toBe(true);
  });
});

describe("contraste", () => {
  it("negro sobre blanco es 21:1", () => {
    expect(Math.round(contrastRatio("#000000", "#ffffff"))).toBe(21);
  });
  it("avisa de botones ilegibles", () => {
    const w = contrastWarnings({
      primaryColor: "#ffff00",
      buttonTextColor: "#ffffff",
      backgroundColor: "#ffffff",
      textColor: "#000000",
    });
    expect(w).toHaveLength(1);
  });
});

describe("buildEmbedSnippets", () => {
  it("genera enlace, iframe, script y botón flotante", () => {
    const s = buildEmbedSnippets("https://reservas.example.com/", "la-trattoria", { language: "en" });
    expect(s.directUrl).toBe("https://reservas.example.com/book/la-trattoria?lang=en");
    expect(s.iframe).toContain('src="https://reservas.example.com/book/la-trattoria?embed=1&lang=en"');
    expect(s.script).toContain('data-reservas-widget="la-trattoria"');
    expect(s.floatingButton).toContain('data-mode="button"');
  });
  it("escapa la etiqueta del botón", () => {
    const s = buildEmbedSnippets("https://x.com", "v", { buttonLabel: '"><script>' });
    expect(s.floatingButton).not.toContain('"><script>');
  });
});

describe("fuentes e idiomas", () => {
  it("la fuente del sistema no carga Google Fonts", () => {
    expect(googleFontHref("system")).toBeNull();
    expect(googleFontHref("lora")).toContain("fonts.googleapis.com");
  });
  it("hay textos para los tres idiomas", () => {
    expect(widgetStrings("ca").confirm).toBe("Confirmar reserva");
    expect(widgetStrings("en").guestsCount(1)).toBe("1 guest");
  });
});
