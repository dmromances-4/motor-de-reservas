/** Idiomas de la ficha del cliente (códigos ISO 639-1). */
export const GUEST_LANGUAGES = ["es", "ca", "en", "fr", "de", "it", "pt"] as const;
export type GuestLanguage = (typeof GUEST_LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<GuestLanguage, string> = {
  es: "Español",
  ca: "Català",
  en: "English",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  pt: "Português",
};

export function languageLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  return (LANGUAGE_LABELS as Record<string, string>)[code] ?? code;
}
