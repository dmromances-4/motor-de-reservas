/**
 * Configuración del widget público de reservas (/book/[slug]): apariencia,
 * campos del formulario e idioma. Puro (sin Prisma) para que lo usen el
 * configurador del panel, la vista previa y el propio widget.
 */
import { z } from "zod";

export const WIDGET_FONTS = {
  system: { label: "Sistema", css: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif", google: null },
  inter: { label: "Inter", css: "'Inter', ui-sans-serif, sans-serif", google: "Inter:wght@400;500;600;700" },
  poppins: { label: "Poppins", css: "'Poppins', ui-sans-serif, sans-serif", google: "Poppins:wght@400;500;600;700" },
  montserrat: { label: "Montserrat", css: "'Montserrat', ui-sans-serif, sans-serif", google: "Montserrat:wght@400;500;600;700" },
  lora: { label: "Lora (serif)", css: "'Lora', ui-serif, Georgia, serif", google: "Lora:wght@400;500;600;700" },
  playfair: { label: "Playfair Display (serif)", css: "'Playfair Display', ui-serif, Georgia, serif", google: "Playfair+Display:wght@400;500;600;700" },
} as const;
export type WidgetFontKey = keyof typeof WIDGET_FONTS;
export const WIDGET_FONT_KEYS = Object.keys(WIDGET_FONTS) as WidgetFontKey[];

export const WIDGET_LANGUAGES = {
  es: "Español",
  ca: "Català",
  en: "English",
} as const;
export type WidgetLanguage = keyof typeof WIDGET_LANGUAGES;
export const WIDGET_LANGUAGE_KEYS = Object.keys(WIDGET_LANGUAGES) as WidgetLanguage[];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color no válido (usa #RRGGBB)");

export const widgetSettingsSchema = z.object({
  primaryColor: hex,
  buttonTextColor: hex,
  backgroundColor: hex,
  textColor: hex,
  borderRadius: z.coerce.number().int().min(0).max(24),
  fontFamily: z.enum(WIDGET_FONT_KEYS as [WidgetFontKey, ...WidgetFontKey[]]),
  defaultLanguage: z.enum(WIDGET_LANGUAGE_KEYS as [WidgetLanguage, ...WidgetLanguage[]]),
  welcomeMessage: z
    .string()
    .trim()
    .max(280, "El mensaje de bienvenida no puede superar 280 caracteres")
    .nullable()
    .optional()
    .transform((v) => v || null),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//.test(v), "URL de logo no válida")
    .nullable()
    .optional()
    .transform((v) => v || null),
  phoneRequired: z.boolean(),
  askAllergies: z.boolean(),
  askOccasion: z.boolean(),
  askNotes: z.boolean(),
  askPromoCode: z.boolean(),
});
export type WidgetSettingsInput = z.input<typeof widgetSettingsSchema>;
export type WidgetConfig = z.output<typeof widgetSettingsSchema>;

export const DEFAULT_WIDGET_SETTINGS: Omit<WidgetConfig, "primaryColor" | "logoUrl"> = {
  buttonTextColor: "#ffffff",
  backgroundColor: "#ffffff",
  textColor: "#1f2937",
  borderRadius: 12,
  fontFamily: "system",
  defaultLanguage: "es",
  welcomeMessage: null,
  phoneRequired: false,
  askAllergies: true,
  askOccasion: false,
  askNotes: true,
  askPromoCode: true,
};

type StoredSettings = Partial<Record<keyof typeof DEFAULT_WIDGET_SETTINGS, unknown>> | null | undefined;

function pick<T>(value: unknown, valid: (v: unknown) => v is T, fallback: T): T {
  return valid(value) ? value : fallback;
}
const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
const isBool = (v: unknown): v is boolean => typeof v === "boolean";

/** Mezcla la configuración guardada (o ninguna) con los valores por defecto. */
export function resolveWidgetConfig(
  venue: { primaryColor: string; logoUrl: string | null; language?: string | null },
  stored: StoredSettings,
): WidgetConfig {
  const d = DEFAULT_WIDGET_SETTINGS;
  const s = stored ?? {};
  const lang = (s.defaultLanguage ?? venue.language) as string;
  return {
    primaryColor: isHex(venue.primaryColor) ? venue.primaryColor : "#1a1a2e",
    logoUrl: venue.logoUrl,
    buttonTextColor: pick(s.buttonTextColor, isHex, d.buttonTextColor),
    backgroundColor: pick(s.backgroundColor, isHex, d.backgroundColor),
    textColor: pick(s.textColor, isHex, d.textColor),
    borderRadius:
      typeof s.borderRadius === "number" && s.borderRadius >= 0 && s.borderRadius <= 24
        ? s.borderRadius
        : d.borderRadius,
    fontFamily: (WIDGET_FONT_KEYS as string[]).includes(s.fontFamily as string)
      ? (s.fontFamily as WidgetFontKey)
      : d.fontFamily,
    defaultLanguage: (WIDGET_LANGUAGE_KEYS as string[]).includes(lang) ? (lang as WidgetLanguage) : d.defaultLanguage,
    welcomeMessage: typeof s.welcomeMessage === "string" && s.welcomeMessage.trim() ? s.welcomeMessage : null,
    phoneRequired: pick(s.phoneRequired, isBool, d.phoneRequired),
    askAllergies: pick(s.askAllergies, isBool, d.askAllergies),
    askOccasion: pick(s.askOccasion, isBool, d.askOccasion),
    askNotes: pick(s.askNotes, isBool, d.askNotes),
    askPromoCode: pick(s.askPromoCode, isBool, d.askPromoCode),
  };
}

/** Elige el idioma: ?lang= si es válido, si no el por defecto del local. */
export function pickLanguage(requested: string | null | undefined, fallback: WidgetLanguage): WidgetLanguage {
  const short = requested?.toLowerCase().slice(0, 2);
  return short && (WIDGET_LANGUAGE_KEYS as string[]).includes(short) ? (short as WidgetLanguage) : fallback;
}

/** URL de la hoja de Google Fonts para la fuente (null = fuente del sistema). */
export function googleFontHref(font: WidgetFontKey): string | null {
  const family = WIDGET_FONTS[font]?.google;
  return family ? `https://fonts.googleapis.com/css2?family=${family}&display=swap` : null;
}

/** Luminancia relativa WCAG de un color #RRGGBB. */
export function relativeLuminance(color: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contraste WCAG entre dos colores (1–21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Avisos de accesibilidad para el configurador (contraste insuficiente). */
export function contrastWarnings(config: Pick<WidgetConfig, "primaryColor" | "buttonTextColor" | "backgroundColor" | "textColor">): string[] {
  const warnings: string[] = [];
  if (contrastRatio(config.primaryColor, config.buttonTextColor) < 4.5) {
    warnings.push("El texto de los botones tiene poco contraste con el color principal.");
  }
  if (contrastRatio(config.backgroundColor, config.textColor) < 4.5) {
    warnings.push("El texto tiene poco contraste con el fondo.");
  }
  return warnings;
}

// ---------------------------------------------------------------------------
// Códigos para incrustar

export type EmbedSnippets = {
  directUrl: string;
  iframe: string;
  script: string;
  floatingButton: string;
};

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function buildEmbedSnippets(
  baseUrl: string,
  slug: string,
  options: { language?: WidgetLanguage; buttonLabel?: string; color?: string } = {},
): EmbedSnippets {
  const base = baseUrl.replace(/\/$/, "");
  const lang = options.language && options.language !== "es" ? options.language : null;
  const directUrl = `${base}/book/${slug}${lang ? `?lang=${lang}` : ""}`;
  const embedUrl = `${base}/book/${slug}?embed=1${lang ? `&lang=${lang}` : ""}`;
  const langAttr = lang ? ` data-lang="${lang}"` : "";
  const label = escapeAttr(options.buttonLabel ?? "Reservar mesa");
  const color = options.color ? ` data-color="${escapeAttr(options.color)}"` : "";
  return {
    directUrl,
    iframe: `<iframe src="${embedUrl}" title="Reservar mesa" width="100%" height="720" style="border:0;max-width:520px;width:100%" loading="lazy"></iframe>`,
    script: `<div data-reservas-widget="${escapeAttr(slug)}"${langAttr}></div>\n<script src="${base}/embed.js" async></script>`,
    floatingButton: `<script src="${base}/embed.js" data-venue="${escapeAttr(slug)}" data-mode="button" data-label="${label}"${color}${langAttr} async></script>`,
  };
}
