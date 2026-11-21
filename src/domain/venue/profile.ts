/**
 * Perfil público del local (ficha del marketplace y cabecera del widget).
 */
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  normalizeSocialUrl,
  venueAmbienceSchema,
  venueAwardsSchema,
  venueIdentitySchema,
  venuePreferencesSchema,
  venuePricingSchema,
} from "./taxonomy";

export const MAX_GALLERY_PHOTOS = 12;

const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v.startsWith("/") || /^https?:\/\//.test(v), "URL de imagen no válida");

const optionalUrl = (label: string) =>
  z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https?:\/\//.test(v), `${label}: usa una URL que empiece por https://`)
    .optional()
    .transform((v) => v || null);

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}: máximo ${max} caracteres`)
    .optional()
    .transform((v) => v || null);

export const venueProfileSchema = z
  .object({
    name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(80),
    phone: optionalText(30, "Teléfono"),
    address: optionalText(200, "Dirección"),
    postalCode: optionalText(10, "Código postal"),
    city: optionalText(80, "Ciudad"),
    description: optionalText(1500, "Descripción"),
    coverImageUrl: z
      .union([imageUrl, z.literal("")])
      .optional()
      .transform((v) => v || null),
    galleryUrls: z.array(imageUrl).max(MAX_GALLERY_PHOTOS, `Máximo ${MAX_GALLERY_PHOTOS} fotos`),
    menuUrl: optionalUrl("Carta"),
    websiteUrl: optionalUrl("Web"),
    facebookUrl: optionalUrl("Facebook"),
    tripAdvisorUrl: optionalUrl("TripAdvisor"),
    theForkUrl: optionalUrl("TheFork"),
    instagramUrl: z.string().trim().max(500).optional(),
    tiktokUrl: z.string().trim().max(500).optional(),
    isListedOnMarketplace: z.boolean(),
    agentChatEnabled: z.boolean(),
    agentTableOptimizationEnabled: z.boolean(),
  })
  .and(venueIdentitySchema)
  .and(venueAmbienceSchema)
  .and(venuePricingSchema)
  .and(venueAwardsSchema)
  .and(venuePreferencesSchema);
export type VenueProfileInput = z.input<typeof venueProfileSchema>;

const TAXONOMY_MESSAGES: Record<string, string> = {
  "Invalid taxonomy tag": "Hay una etiqueta no reconocida",
  "michelinStars requiere el galardón MICHELIN": "Para indicar estrellas Michelin marca el galardón Michelin",
  "fiftyBestRank requiere el galardón FIFTY_BEST": "Para indicar el ranking marca el galardón 50 Best",
};

export function profileErrorMessage(error: z.ZodError): string {
  const message = error.issues[0]?.message ?? "Datos no válidos";
  return TAXONOMY_MESSAGES[message] ?? message;
}

/** Qué le falta al perfil para lucir en el marketplace (para la checklist). */
export function profileGaps(p: {
  description: string | null;
  coverImageUrl: string | null;
  cuisineTypes: string[];
  address: string | null;
  city: string | null;
  averageTicketRange: string | null;
}): string[] {
  const gaps: string[] = [];
  if (!p.description) gaps.push("descripción");
  if (!p.coverImageUrl) gaps.push("foto de portada");
  if (!p.cuisineTypes.length) gaps.push("tipo de cocina");
  if (!p.address || !p.city) gaps.push("dirección y ciudad");
  if (!p.averageTicketRange) gaps.push("precio medio");
  return gaps;
}

export async function updateVenueProfile(venueId: string, input: VenueProfileInput) {
  const data = venueProfileSchema.parse(input);
  await prisma.venue.update({
    where: { id: venueId },
    data: {
      ...data,
      instagramUrl: normalizeSocialUrl(data.instagramUrl, "instagram") ?? null,
      tiktokUrl: normalizeSocialUrl(data.tiktokUrl, "tiktok") ?? null,
      neighborhood: data.neighborhood?.trim() || null,
      dailyMenuDescription: data.dailyMenuDescription || null,
      averageTicketRange: data.averageTicketRange ?? null,
      michelinStars: data.michelinStars ?? null,
      fiftyBestRank: data.fiftyBestRank ?? null,
      dressCode: data.dressCode ?? null,
    },
  });
}
