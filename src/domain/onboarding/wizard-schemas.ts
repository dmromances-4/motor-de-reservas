/**
 * Esquemas de cada paso del asistente (puros, usables en cliente y servidor)
 * y forma del borrador guardado en VenueOnboarding.draft.
 */
import { z } from "zod";
import {
  AVERAGE_TICKET_RANGES,
  CUISINE_TYPES,
  ESTABLISHMENT_TYPES,
} from "@/domain/venue/taxonomy";
import { validateServiceProposals, type ServiceProposal } from "@/domain/venue/opening-hours";
import { contrastRatio } from "@/domain/widget/config";
import { quickFloorProblem, quickFloorShape } from "./quick-floor";

/** Igual que MAX_GALLERY_PHOTOS de profile.ts (no se importa: arrastraría Prisma al cliente). */
export const MAX_GALLERY_PHOTOS = 12;

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}: máximo ${max} caracteres`)
    .optional()
    .nullable()
    .transform((v) => v || null);

const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v.startsWith("/") || /^https:\/\//.test(v), "URL de imagen no válida");

const websiteUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((v) => {
    if (!v) return null;
    return /^https?:\/\//i.test(v) ? v : `https://${v}`;
  })
  .refine((v) => {
    if (!v) return true;
    try {
      const url = new URL(v);
      return url.hostname.includes(".");
    } catch {
      return false;
    }
  }, "La web no parece una dirección válida");

/** Paso 1 (alta manual o confirmación de lo encontrado en Google). */
export const basicsSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(80, "Nombre demasiado largo"),
  address: optionalText(200, "Dirección"),
  city: optionalText(80, "Ciudad"),
  postalCode: optionalText(10, "Código postal"),
  phone: optionalText(30, "Teléfono"),
});
export type BasicsInput = z.input<typeof basicsSchema>;

const ids = (options: { id: string }[]) => new Set(options.map((o) => o.id));
const CUISINE_IDS = ids(CUISINE_TYPES);
const ESTABLISHMENT_IDS = ids(ESTABLISHMENT_TYPES);
const TICKET_IDS = new Set<string>(AVERAGE_TICKET_RANGES.map((r) => r.id));

const serviceDaySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  openTime: z.string(),
  closeTime: z.string(),
});

export const serviceProposalSchema = z.object({
  name: z.string().trim().max(40, "Nombre de turno demasiado largo"),
  durationMinutes: z.coerce.number().int(),
  days: z.array(serviceDaySchema).max(7),
});

/** Paso 2: datos de la ficha + turnos. */
export const detailsSchema = basicsSchema
  .extend({
    websiteUrl,
    description: optionalText(1500, "Descripción"),
    cuisineTypes: z.array(z.string()).max(4, "Elige como máximo 4 tipos de cocina"),
    establishmentTypes: z.array(z.string()).max(3, "Elige como máximo 3 tipos de local"),
    averageTicketRange: z
      .string()
      .nullable()
      .optional()
      .transform((v) => v || null),
    coverImageUrl: z
      .union([imageUrl, z.literal(""), z.null()])
      .optional()
      .transform((v) => v || null),
    galleryUrls: z.array(imageUrl).max(MAX_GALLERY_PHOTOS, `Máximo ${MAX_GALLERY_PHOTOS} fotos`),
    services: z.array(serviceProposalSchema).max(6, "Como máximo 6 turnos"),
  })
  .superRefine((v, ctx) => {
    if (v.cuisineTypes.some((c) => !CUISINE_IDS.has(c))) {
      ctx.addIssue({ code: "custom", message: "Hay un tipo de cocina no reconocido" });
    }
    if (v.establishmentTypes.some((c) => !ESTABLISHMENT_IDS.has(c))) {
      ctx.addIssue({ code: "custom", message: "Hay un tipo de local no reconocido" });
    }
    if (v.averageTicketRange && !TICKET_IDS.has(v.averageTicketRange)) {
      ctx.addIssue({ code: "custom", message: "Rango de precio no válido" });
    }
    const issue = validateServiceProposals(v.services as ServiceProposal[])[0];
    if (issue) {
      const name = v.services[issue.service]?.name;
      ctx.addIssue({ code: "custom", message: name ? `${name}: ${issue.message}` : issue.message });
    }
  });
export type DetailsInput = z.input<typeof detailsSchema>;

/** Paso 3: sala rápida o aforo sin mesas. */
export const floorStepSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("tables"), ...quickFloorShape }),
  z.object({
    mode: z.literal("simple"),
    totalCapacity: z.coerce.number().int().min(1, "El aforo debe ser al menos 1").max(5000, "Aforo máximo 5000"),
  }),
]);
export type FloorStepInput = z.input<typeof floorStepSchema>;

/** Valida el paso 3 completo (esquema + total de mesas). */
export function parseFloorStep(input: unknown) {
  const data = floorStepSchema.parse(input);
  if (data.mode === "tables") {
    const problem = quickFloorProblem(data.groups);
    if (problem) {
      throw new z.ZodError([{ code: "custom", message: problem, path: ["groups"], input: data.groups }]);
    }
  }
  return data;
}

export const MIN_ADVANCE_OPTIONS = [
  { minutes: 0, label: "Sin mínimo" },
  { minutes: 30, label: "30 minutos" },
  { minutes: 60, label: "1 hora" },
  { minutes: 120, label: "2 horas" },
  { minutes: 240, label: "4 horas" },
  { minutes: 1440, label: "1 día" },
] as const;

export const MAX_ADVANCE_OPTIONS = [
  { days: 14, label: "2 semanas" },
  { days: 30, label: "1 mes" },
  { days: 60, label: "2 meses" },
  { days: 90, label: "3 meses" },
  { days: 180, label: "6 meses" },
  { days: 365, label: "1 año" },
] as const;

export const DURATION_OPTIONS = [60, 75, 90, 105, 120, 150, 180] as const;

/** Paso 4: reglas básicas. */
export const rulesStepSchema = z
  .object({
    durationMinutes: z.coerce.number().int().min(15, "Duración mínima 15 min").max(600, "Duración máxima 600 min"),
    minAdvanceMinutes: z.coerce.number().int().min(0).max(14 * 24 * 60, "Antelación mínima: hasta 14 días"),
    maxAdvanceDays: z.coerce.number().int().min(1, "Antelación máxima: al menos 1 día").max(730),
    maxOnlinePartySize: z.coerce.number().int().min(1, "Al menos 1 comensal").max(50, "Máximo 50 comensales"),
    requiresManualValidation: z.boolean(),
  })
  .refine((r) => r.minAdvanceMinutes < r.maxAdvanceDays * 24 * 60, {
    message: "La antelación mínima debe ser menor que la máxima",
  });
export type RulesStepInput = z.input<typeof rulesStepSchema>;

export const WIDGET_PALETTE = [
  "#1a1a2e",
  "#2bb3a6",
  "#5e53e9",
  "#c2410c",
  "#b91c1c",
  "#be185d",
  "#15803d",
  "#0369a1",
  "#854d0e",
  "#111827",
] as const;

/** Texto de botón legible (blanco o casi negro) sobre el color elegido. */
export function readableTextOn(color: string): string {
  return contrastRatio(color, "#ffffff") >= contrastRatio(color, "#111827") ? "#ffffff" : "#111827";
}

/** Paso 5: color y logo del widget. */
export const widgetStepSchema = z.object({
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color no válido (usa #RRGGBB)"),
  logoUrl: z
    .union([imageUrl, z.literal(""), z.null()])
    .optional()
    .transform((v) => v || null),
});
export type WidgetStepInput = z.input<typeof widgetStepSchema>;

/** Lo que se guarda en VenueOnboarding.draft (solo para mostrar y retomar). */
export type OnboardingDraft = {
  source?: "google" | "manual";
  google?: {
    placeId: string;
    googleMapsUri: string | null;
    rating: number | null;
    reviewCount: number | null;
    weekdayText: string[];
    servicesFromGoogle: boolean;
    photoAttributions: string[];
    importedAt: string;
  };
  /** Fotos importadas (ya copiadas a /api/uploads). */
  importedPhotos?: string[];
};

export function parseDraft(value: unknown): OnboardingDraft {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as OnboardingDraft;
}

export function firstZodMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos";
}
