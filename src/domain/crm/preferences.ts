import { z } from "zod";

/**
 * Preferencias estructuradas del cliente (columna JSON `Guest.preferences`).
 *
 * Se guardan como claves estables (no texto libre) para poder filtrar y
 * mostrarlas como avisos en la reserva y en la vista Host. El campo de texto
 * libre `Guest.allergies` se mantiene como "otras alergias".
 */

/** Los 14 alérgenos de declaración obligatoria (Reglamento UE 1169/2011). */
export const ALLERGENS = {
  gluten: "Gluten",
  crustaceans: "Crustáceos",
  eggs: "Huevo",
  fish: "Pescado",
  peanuts: "Cacahuete",
  soy: "Soja",
  milk: "Leche",
  nuts: "Frutos de cáscara",
  celery: "Apio",
  mustard: "Mostaza",
  sesame: "Sésamo",
  sulphites: "Sulfitos",
  lupin: "Altramuces",
  molluscs: "Moluscos",
} as const;

export const INTOLERANCES = {
  lactose: "Lactosa",
  fructose: "Fructosa",
  histamine: "Histamina",
  sorbitol: "Sorbitol",
} as const;

export const DIETS = {
  vegetarian: "Vegetariana",
  vegan: "Vegana",
  pescatarian: "Pescetariana",
  celiac: "Celíaca",
  halal: "Halal",
  kosher: "Kosher",
  low_salt: "Baja en sal",
  pregnant: "Embarazo",
} as const;

export const ACCESSIBILITY = {
  wheelchair: "Silla de ruedas",
  reduced_mobility: "Movilidad reducida",
  visual: "Discapacidad visual",
  hearing: "Discapacidad auditiva",
  service_dog: "Perro de asistencia",
} as const;

export const OCCASIONS = {
  birthday: "Cumpleaños",
  anniversary: "Aniversario",
  business: "Negocios",
  romantic: "Romántica",
  family: "Familiar",
  celebration: "Celebración",
} as const;

type Keys<T> = Extract<keyof T, string>;
const keysOf = <T extends Record<string, string>>(o: T) => Object.keys(o) as [Keys<T>, ...Keys<T>[]];

const uniqueList = <T extends [string, ...string[]]>(values: T) =>
  z
    .array(z.string())
    .default([])
    .transform((list) => [
      ...new Set(list.filter((v): v is T[number] => (values as readonly string[]).includes(v))),
    ]);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const guestPreferencesSchema = z.object({
  allergens: uniqueList(keysOf(ALLERGENS)),
  intolerances: uniqueList(keysOf(INTOLERANCES)),
  diets: uniqueList(keysOf(DIETS)),
  accessibility: uniqueList(keysOf(ACCESSIBILITY)),
  occasions: uniqueList(keysOf(OCCASIONS)),
  highChair: z.boolean().default(false),
  preferredZone: optionalText(80),
  preferredTable: optionalText(80),
  seatingNotes: optionalText(300),
  otherNotes: optionalText(500),
});

export type GuestPreferences = z.output<typeof guestPreferencesSchema>;
export type GuestPreferencesInput = z.input<typeof guestPreferencesSchema>;

export const EMPTY_PREFERENCES: GuestPreferences = guestPreferencesSchema.parse({});

/** Lee el JSON guardado tolerando datos antiguos o corruptos. */
export function parsePreferences(raw: unknown): GuestPreferences {
  if (!raw || typeof raw !== "object") return { ...EMPTY_PREFERENCES };
  const res = guestPreferencesSchema.safeParse(raw);
  return res.success ? res.data : { ...EMPTY_PREFERENCES };
}

export function hasAnyPreference(p: GuestPreferences): boolean {
  return (
    p.allergens.length > 0 ||
    p.intolerances.length > 0 ||
    p.diets.length > 0 ||
    p.accessibility.length > 0 ||
    p.occasions.length > 0 ||
    p.highChair ||
    !!p.preferredZone ||
    !!p.preferredTable ||
    !!p.seatingNotes ||
    !!p.otherNotes
  );
}

/** Une dos conjuntos de preferencias (fusión de duplicados): listas unidas, textos del principal. */
export function mergePreferences(primary: GuestPreferences, secondary: GuestPreferences): GuestPreferences {
  const union = <T extends string>(a: T[], b: T[]) => [...new Set([...a, ...b])];
  return {
    allergens: union(primary.allergens, secondary.allergens),
    intolerances: union(primary.intolerances, secondary.intolerances),
    diets: union(primary.diets, secondary.diets),
    accessibility: union(primary.accessibility, secondary.accessibility),
    occasions: union(primary.occasions, secondary.occasions),
    highChair: primary.highChair || secondary.highChair,
    preferredZone: primary.preferredZone ?? secondary.preferredZone,
    preferredTable: primary.preferredTable ?? secondary.preferredTable,
    seatingNotes: primary.seatingNotes ?? secondary.seatingNotes,
    otherNotes: primary.otherNotes ?? secondary.otherNotes,
  };
}

// ---------------------------------------------------------------------------
// Avisos para sala (reserva y vista Host)
// ---------------------------------------------------------------------------

export type GuestAlertLevel = "danger" | "warning" | "info" | "vip";
export type GuestAlertKind =
  | "allergy"
  | "intolerance"
  | "diet"
  | "accessibility"
  | "highChair"
  | "seating"
  | "occasion"
  | "vip"
  | "birthday"
  | "anniversary"
  | "noShow"
  | "pinnedNote";

export type GuestAlert = { kind: GuestAlertKind; level: GuestAlertLevel; label: string };

export type GuestAlertInput = {
  preferences: unknown;
  allergies?: string | null;
  isVip?: boolean;
  /** Tiene la etiqueta automática VIP. */
  autoVip?: boolean;
  birthday?: Date | null;
  anniversary?: Date | null;
  noShowCount?: number;
  pinnedNotes?: string[];
};

/**
 * Diferencia en días (con signo) entre la fecha `ref` y el próximo/último
 * aniversario de `date` (solo día y mes), en UTC. Cubre el cambio de año.
 */
export function daysToAnniversary(date: Date, ref: Date): number {
  const refDay = Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate());
  let best = Number.POSITIVE_INFINITY;
  for (const year of [ref.getUTCFullYear() - 1, ref.getUTCFullYear(), ref.getUTCFullYear() + 1]) {
    // 29-feb en año no bisiesto: Date.UTC lo pasa al 1-mar, aceptable.
    const d = Date.UTC(year, date.getUTCMonth(), date.getUTCDate());
    const diff = Math.round((d - refDay) / 86_400_000);
    if (Math.abs(diff) < Math.abs(best)) best = diff;
  }
  return best;
}

function dayLabel(diff: number): string {
  if (diff === 0) return "hoy";
  if (diff === 1) return "mañana";
  if (diff === -1) return "ayer";
  return diff > 0 ? `en ${diff} días` : `hace ${-diff} días`;
}

/** Ventana en días alrededor de la reserva en la que se avisa de cumpleaños/aniversario. */
export const CELEBRATION_WINDOW_DAYS = 7;

/**
 * Avisos a mostrar al equipo para un cliente en la fecha `at` (normalmente la
 * fecha de la reserva). Orden: primero lo crítico (alergias).
 */
export function guestAlerts(input: GuestAlertInput, at: Date = new Date()): GuestAlert[] {
  const p = parsePreferences(input.preferences);
  const alerts: GuestAlert[] = [];

  const allergyLabels = p.allergens.map((a) => ALLERGENS[a]);
  const freeAllergies = input.allergies?.trim();
  if (allergyLabels.length || freeAllergies) {
    alerts.push({
      kind: "allergy",
      level: "danger",
      label: `Alergia: ${[...allergyLabels, ...(freeAllergies ? [freeAllergies] : [])].join(", ")}`,
    });
  }
  if (p.intolerances.length) {
    alerts.push({
      kind: "intolerance",
      level: "warning",
      label: `Intolerancia: ${p.intolerances.map((i) => INTOLERANCES[i]).join(", ")}`,
    });
  }
  if (p.diets.length) {
    alerts.push({
      kind: "diet",
      level: "warning",
      label: `Dieta ${p.diets.map((d) => DIETS[d].toLowerCase()).join(", ")}`,
    });
  }
  if (p.accessibility.length) {
    alerts.push({
      kind: "accessibility",
      level: "warning",
      label: p.accessibility.map((a) => ACCESSIBILITY[a]).join(", "),
    });
  }
  if (p.highChair) alerts.push({ kind: "highChair", level: "info", label: "Necesita trona" });

  const seating = [p.preferredZone, p.preferredTable].filter(Boolean).join(" · ");
  if (seating) alerts.push({ kind: "seating", level: "info", label: `Prefiere ${seating}` });

  if (input.isVip || input.autoVip) alerts.push({ kind: "vip", level: "vip", label: "VIP" });

  if (input.birthday) {
    const diff = daysToAnniversary(input.birthday, at);
    if (Math.abs(diff) <= CELEBRATION_WINDOW_DAYS) {
      alerts.push({ kind: "birthday", level: "vip", label: `Cumpleaños ${dayLabel(diff)}` });
    }
  }
  if (input.anniversary) {
    const diff = daysToAnniversary(input.anniversary, at);
    if (Math.abs(diff) <= CELEBRATION_WINDOW_DAYS) {
      alerts.push({ kind: "anniversary", level: "vip", label: `Aniversario ${dayLabel(diff)}` });
    }
  }
  if ((input.noShowCount ?? 0) >= 2) {
    alerts.push({ kind: "noShow", level: "warning", label: `${input.noShowCount} no-shows previos` });
  }
  for (const note of input.pinnedNotes ?? []) {
    alerts.push({ kind: "pinnedNote", level: "info", label: note });
  }
  return alerts;
}
