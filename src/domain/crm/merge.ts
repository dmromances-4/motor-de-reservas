import type { ConsentSource } from "@/generated/prisma/client";
import { mergePreferences, parsePreferences, type GuestPreferences } from "./preferences";

/**
 * Plan de fusión de dos clientes: el principal sobrevive y absorbe al
 * secundario. Lógica pura; la reasignación de relaciones la hace merge-service.
 */

export const MERGE_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "company",
  "preferredLanguage",
  "birthday",
  "anniversary",
] as const;
export type MergeField = (typeof MERGE_FIELDS)[number];

export const MERGE_FIELD_LABELS: Record<MergeField, string> = {
  firstName: "Nombre",
  lastName: "Apellidos",
  email: "Email",
  phone: "Teléfono",
  company: "Empresa",
  preferredLanguage: "Idioma",
  birthday: "Cumpleaños",
  anniversary: "Aniversario",
};

export type MergeChoice = "primary" | "secondary";
export type MergeChoices = Partial<Record<MergeField, MergeChoice>>;

export type MergeableGuest = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  preferredLanguage: string | null;
  birthday: Date | null;
  anniversary: Date | null;
  notes: string | null;
  allergies: string | null;
  isVip: boolean;
  preferences: unknown;
  lifetimeSpendCents: number;
  marketingEmail: boolean;
  marketingSms: boolean;
  marketingWhatsapp: boolean;
  marketingConsentAt: Date | null;
  marketingConsentSource: ConsentSource | null;
  createdAt: Date;
};

export type MergedGuestData = {
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  preferredLanguage: string | null;
  birthday: Date | null;
  anniversary: Date | null;
  notes: string | null;
  allergies: string | null;
  isVip: boolean;
  preferences: GuestPreferences;
  lifetimeSpendCents: number;
  marketingEmail: boolean;
  marketingSms: boolean;
  marketingWhatsapp: boolean;
  marketingConsentAt: Date | null;
  marketingConsentSource: ConsentSource | null;
  createdAt: Date;
};

const isEmpty = (v: unknown) => v == null || (typeof v === "string" && v.trim() === "");

/** Valor por defecto de un campo: el del principal salvo que esté vacío. */
export function defaultChoice(field: MergeField, primary: MergeableGuest, secondary: MergeableGuest): MergeChoice {
  return isEmpty(primary[field]) && !isEmpty(secondary[field]) ? "secondary" : "primary";
}

function joinText(a: string | null, b: string | null, sep: string): string | null {
  const parts: string[] = [];
  for (const v of [a, b]) {
    const t = v?.trim();
    if (t && !parts.some((p) => p.toLowerCase() === t.toLowerCase())) parts.push(t);
  }
  return parts.length ? parts.join(sep) : null;
}

export function planMerge(
  primary: MergeableGuest,
  secondary: MergeableGuest,
  choices: MergeChoices = {},
): MergedGuestData {
  if (primary.id === secondary.id) throw new Error("No se puede fusionar un cliente consigo mismo");
  const pick = <F extends MergeField>(field: F): MergeableGuest[F] => {
    const choice = choices[field] ?? defaultChoice(field, primary, secondary);
    return choice === "secondary" ? secondary[field] : primary[field];
  };

  // Consentimiento: prevalece la decisión más reciente (es la última voluntad del cliente).
  const consentFrom =
    secondary.marketingConsentAt &&
    (!primary.marketingConsentAt || secondary.marketingConsentAt > primary.marketingConsentAt)
      ? secondary
      : primary;

  const firstName = (pick("firstName") as string | null)?.trim() || primary.firstName;

  return {
    firstName,
    lastName: pick("lastName"),
    email: pick("email"),
    phone: pick("phone"),
    company: pick("company"),
    preferredLanguage: pick("preferredLanguage"),
    birthday: pick("birthday"),
    anniversary: pick("anniversary"),
    notes: joinText(primary.notes, secondary.notes, "\n\n"),
    allergies: joinText(primary.allergies, secondary.allergies, ", "),
    isVip: primary.isVip || secondary.isVip,
    preferences: mergePreferences(parsePreferences(primary.preferences), parsePreferences(secondary.preferences)),
    lifetimeSpendCents: primary.lifetimeSpendCents + secondary.lifetimeSpendCents,
    marketingEmail: consentFrom.marketingEmail,
    marketingSms: consentFrom.marketingSms,
    marketingWhatsapp: consentFrom.marketingWhatsapp,
    marketingConsentAt: consentFrom.marketingConsentAt,
    marketingConsentSource: consentFrom.marketingConsentSource,
    createdAt: primary.createdAt < secondary.createdAt ? primary.createdAt : secondary.createdAt,
  };
}
