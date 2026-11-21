/**
 * Importación de un local desde Google Places (API New): ficha, taxonomía,
 * precio, valoración, horarios → turnos y fotos (copiadas a UPLOADS_DIR para
 * no depender de la caducidad de Google ni gastar cuota en cada visita).
 *
 * La usan el asistente de alta y la tarjeta de Integraciones.
 */
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { fetchPlaceRaw } from "@/lib/google-places";
import {
  mapPlaceToVenueProfile,
  type ImportedVenueProfile,
} from "@/domain/venue/google-place-mapping";
import { ALL_PREFERENCE_TAGS, VENUE_FEATURES } from "@/domain/venue/taxonomy";
import { importPlacePhotos, type PhotoDeps } from "@/domain/onboarding/google-photos";
import { connectIntegration, markIntegrationSynced } from "./connection-service";

/** Detalles de Google ya mapeados a nuestro modelo (null si no hay clave o falla). */
export async function fetchImportedProfile(
  placeId: string,
  sessionToken?: string,
): Promise<ImportedVenueProfile | null> {
  const place = await fetchPlaceRaw(placeId, { sessionToken });
  if (!place?.id) return null;
  return mapPlaceToVenueProfile(place);
}

const FEATURE_IDS = new Set(VENUE_FEATURES.map((f) => f.id));
const PREFERENCE_IDS = new Set(ALL_PREFERENCE_TAGS.map((t) => t.id));

/**
 * Datos de la ficha que se escriben en Venue. `onlyEmpty` respeta lo que el
 * local ya hubiera rellenado (resincronizar desde Integraciones).
 */
export function venueDataFromProfile(
  profile: ImportedVenueProfile,
  current: Partial<Record<string, unknown>> | null = null,
): Prisma.VenueUpdateInput {
  const keep = <T>(key: string, value: T | null | undefined): T | undefined => {
    if (value === null || value === undefined) return undefined;
    if (current) {
      const existing = current[key];
      const empty =
        existing === null || existing === undefined || existing === "" || (Array.isArray(existing) && existing.length === 0);
      if (!empty) return undefined;
    }
    return value;
  };
  const arr = (values: string[]) => (values.length ? values : null);
  return {
    googlePlaceId: profile.placeId || undefined,
    name: current ? undefined : profile.name,
    address: keep("address", profile.address),
    city: keep("city", profile.city),
    postalCode: keep("postalCode", profile.postalCode),
    neighborhood: keep("neighborhood", profile.neighborhood),
    phone: keep("phone", profile.phone),
    websiteUrl: keep("websiteUrl", profile.website),
    description: keep("description", profile.description),
    latitude: profile.latitude ?? undefined,
    longitude: profile.longitude ?? undefined,
    averageRating: profile.rating ?? undefined,
    reviewCount: profile.reviewCount ?? undefined,
    averageTicketRange: keep("averageTicketRange", profile.averageTicketRange),
    establishmentTypes: keep("establishmentTypes", arr(profile.establishmentTypes)),
    cuisineTypes: keep("cuisineTypes", arr(profile.cuisineTypes)),
    venueFeatures: keep("venueFeatures", arr(profile.venueFeatures.filter((f) => FEATURE_IDS.has(f)))),
    preferenceTags: keep("preferenceTags", arr(profile.preferenceTags.filter((t) => PREFERENCE_IDS.has(t)))),
    businessHours: profile.weekdayText.length ? { weekdayText: profile.weekdayText } : undefined,
  };
}

/**
 * Copia las fotos de Google al almacenamiento propio y las coloca como
 * portada + galería (sin pisar fotos subidas a mano).
 */
export async function importProfilePhotos(
  venueId: string,
  profile: ImportedVenueProfile,
  deps?: PhotoDeps,
): Promise<string[]> {
  if (!profile.photoNames.length || !profile.placeId) return [];
  return importPlacePhotos(
    { venueId, placeId: profile.placeId, photoNames: profile.photoNames },
    deps,
  );
}

/** Integraciones > Google: importa (o resincroniza) la ficha de un local existente. */
export async function importFromPlaceId(venueId: string, placeId: string) {
  const profile = await fetchImportedProfile(placeId);
  if (!profile) {
    throw new Error("PLACE_NOT_FOUND");
  }
  const current = await prisma.venue.findUnique({
    where: { id: venueId },
    select: {
      address: true,
      city: true,
      postalCode: true,
      neighborhood: true,
      phone: true,
      websiteUrl: true,
      description: true,
      averageTicketRange: true,
      establishmentTypes: true,
      cuisineTypes: true,
      venueFeatures: true,
      preferenceTags: true,
      coverImageUrl: true,
      galleryUrls: true,
    },
  });
  if (!current) throw new Error("VENUE_NOT_FOUND");

  const photos = current.coverImageUrl || current.galleryUrls.length ? [] : await importProfilePhotos(venueId, profile);
  await prisma.venue.update({
    where: { id: venueId },
    data: {
      ...venueDataFromProfile(profile, current),
      ...(photos.length ? { coverImageUrl: photos[0], galleryUrls: photos.slice(1) } : {}),
    },
  });

  await connectIntegration(venueId, "google_business", {
    externalId: profile.placeId,
    metadata: { name: profile.name, importedAt: new Date().toISOString() },
  });
  await markIntegrationSynced(venueId, "google_business");

  return profile;
}
