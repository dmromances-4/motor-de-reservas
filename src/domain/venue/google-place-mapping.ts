/**
 * Mapeo puro de una respuesta de Places API (New) al perfil de un local:
 * taxonomía propia (`taxonomy.ts`), rango de precio, horarios → turnos y
 * referencias de fotos. Sin efectos: se prueba con fixtures reales.
 */
import type { PlacesApiPlace } from "@/lib/google-places";
import { isPlacePhotoName } from "@/lib/google-places";
import type { AverageTicketRangeId } from "./taxonomy";
import {
  DEFAULT_SERVICE_PROPOSALS,
  proposeServicesFromPeriods,
  type ServiceProposal,
} from "./opening-hours";

/** Perfil importado que revisa el dueño en el paso 2 del asistente. */
export type ImportedVenueProfile = {
  placeId: string;
  name: string;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  neighborhood: string | null;
  phone: string | null;
  website: string | null;
  googleMapsUri: string | null;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  reviewCount: number | null;
  description: string | null;
  averageTicketRange: AverageTicketRangeId | null;
  establishmentTypes: string[];
  cuisineTypes: string[];
  venueFeatures: string[];
  preferenceTags: string[];
  /** Nombres de recurso de foto de Google (`places/…/photos/…`), máx. 6. */
  photoNames: string[];
  photoAttributions: string[];
  weekdayText: string[];
  /** Propuesta de turnos a partir de los horarios (o la de por defecto). */
  services: ServiceProposal[];
  servicesFromGoogle: boolean;
  permanentlyClosed: boolean;
};

export const MAX_IMPORTED_PHOTOS = 6;

/** Tipos de Google → tipo de establecimiento propio. El orden importa (más específico primero). */
const ESTABLISHMENT_BY_TYPE: Array<[string, string]> = [
  ["cocktail_bar", "COCKTAIL_BAR"],
  ["lounge_bar", "COCKTAIL_BAR"],
  ["night_club", "COCKTAIL_BAR"],
  ["tapas_restaurant", "TAPAS_BAR"],
  ["gastropub", "GASTROBAR"],
  ["pub", "GASTROBAR"],
  ["bistro", "BISTRO"],
  ["wine_bar", "WINERY"],
  ["winery", "WINERY"],
  ["cafe", "CAFE"],
  ["coffee_shop", "CAFE"],
  ["tea_house", "CAFE"],
  ["bakery", "CAFE"],
  ["brunch_restaurant", "CAFE"],
];

/** Tipos de Google → cocina propia. */
const CUISINE_BY_TYPE: Record<string, string> = {
  italian_restaurant: "ITALIAN",
  pizza_restaurant: "ITALIAN",
  japanese_restaurant: "JAPANESE",
  sushi_restaurant: "JAPANESE",
  ramen_restaurant: "JAPANESE",
  spanish_restaurant: "SPANISH",
  tapas_restaurant: "SPANISH",
  basque_restaurant: "SPANISH",
  french_restaurant: "FRENCH",
  bistro: "FRENCH",
  mediterranean_restaurant: "MEDITERRANEAN",
  greek_restaurant: "MEDITERRANEAN",
  lebanese_restaurant: "MEDITERRANEAN",
  seafood_restaurant: "SEAFOOD",
  steak_house: "GRILL",
  barbecue_restaurant: "GRILL",
  brazilian_restaurant: "GRILL",
  argentinian_restaurant: "GRILL",
  vegetarian_restaurant: "VEGETARIAN",
  vegan_restaurant: "VEGETARIAN",
  fusion_restaurant: "FUSION",
  asian_fusion_restaurant: "FUSION",
  fine_dining_restaurant: "CREATIVE",
};

const RESTAURANT_LIKE = /(^restaurant$|_restaurant$|^steak_house$|^diner$)/;

export function mapEstablishmentTypes(types: string[], primaryType?: string): string[] {
  const all = primaryType ? [primaryType, ...types] : types;
  const out = new Set<string>();
  for (const [googleType, ours] of ESTABLISHMENT_BY_TYPE) {
    if (all.includes(googleType)) out.add(ours);
  }
  // Un "bar" de cocina española es, en la práctica, un bar de tapas.
  if (all.includes("bar") && out.size === 0) {
    out.add(all.includes("spanish_restaurant") ? "TAPAS_BAR" : "GASTROBAR");
  }
  if (all.some((t) => RESTAURANT_LIKE.test(t)) || out.size === 0) {
    out.add("RESTAURANT");
  }
  return [...out];
}

export function mapCuisineTypes(types: string[], primaryType?: string): string[] {
  const all = primaryType ? [primaryType, ...types] : types;
  const out = new Set<string>();
  for (const t of all) {
    const ours = CUISINE_BY_TYPE[t];
    if (ours) out.add(ours);
  }
  return [...out];
}

const PRICE_LEVEL_RANGE: Record<string, AverageTicketRangeId> = {
  PRICE_LEVEL_FREE: "LT_15",
  PRICE_LEVEL_INEXPENSIVE: "LT_15",
  PRICE_LEVEL_MODERATE: "RANGE_15_30",
  PRICE_LEVEL_EXPENSIVE: "RANGE_30_50",
  PRICE_LEVEL_VERY_EXPENSIVE: "GT_50",
};

function ticketRangeFromAmount(amount: number): AverageTicketRangeId {
  if (amount < 15) return "LT_15";
  if (amount < 30) return "RANGE_15_30";
  if (amount <= 50) return "RANGE_30_50";
  return "GT_50";
}

/**
 * Rango de ticket medio. `priceRange` (importe real por persona) manda sobre
 * `priceLevel` (escala de 4), que es menos preciso.
 */
export function mapTicketRange(place: Pick<PlacesApiPlace, "priceLevel" | "priceRange">): AverageTicketRangeId | null {
  const start = Number(place.priceRange?.startPrice?.units);
  const end = Number(place.priceRange?.endPrice?.units);
  if (Number.isFinite(start) && start > 0) {
    const mid = Number.isFinite(end) && end > start ? (start + end) / 2 : start;
    return ticketRangeFromAmount(mid);
  }
  return place.priceLevel ? PRICE_LEVEL_RANGE[place.priceLevel] ?? null : null;
}

function component(place: PlacesApiPlace, ...types: string[]): string | null {
  for (const type of types) {
    const found = place.addressComponents?.find((c) => c.types?.includes(type));
    if (found?.longText) return found.longText;
  }
  return null;
}

const cleanUrl = (value?: string | null) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};

export function mapPlaceToVenueProfile(place: PlacesApiPlace): ImportedVenueProfile {
  const types = place.types ?? [];
  const venueFeatures: string[] = [];
  if (place.outdoorSeating) venueFeatures.push("OUTDOOR_TERRACE");
  const preferenceTags: string[] = [];
  if (place.servesVegetarianFood) preferenceTags.push("vegetarian");
  if (place.goodForChildren) preferenceTags.push("kids_welcome");
  if (place.allowsDogs) preferenceTags.push("pets_allowed");

  const photos = (place.photos ?? [])
    .filter((p) => isPlacePhotoName(p.name))
    .slice(0, MAX_IMPORTED_PHOTOS);
  const attributions = new Set<string>();
  for (const p of photos) {
    for (const a of p.authorAttributions ?? []) {
      if (a.displayName) attributions.add(a.displayName);
    }
  }

  const proposed = proposeServicesFromPeriods(place.regularOpeningHours?.periods);

  return {
    placeId: place.id ?? "",
    name: place.displayName?.text?.trim() || "Mi restaurante",
    address: place.formattedAddress ?? null,
    city: component(place, "locality", "postal_town", "administrative_area_level_2"),
    postalCode: component(place, "postal_code"),
    neighborhood: component(place, "neighborhood", "sublocality_level_1", "sublocality"),
    phone: place.nationalPhoneNumber ?? place.internationalPhoneNumber ?? null,
    website: cleanUrl(place.websiteUri),
    googleMapsUri: cleanUrl(place.googleMapsUri),
    latitude: place.location?.latitude ?? null,
    longitude: place.location?.longitude ?? null,
    rating: typeof place.rating === "number" ? place.rating : null,
    reviewCount: typeof place.userRatingCount === "number" ? place.userRatingCount : null,
    description: place.editorialSummary?.text ?? null,
    averageTicketRange: mapTicketRange(place),
    establishmentTypes: mapEstablishmentTypes(types, place.primaryType),
    cuisineTypes: mapCuisineTypes(types, place.primaryType),
    venueFeatures,
    preferenceTags,
    photoNames: photos.map((p) => p.name as string),
    photoAttributions: [...attributions],
    weekdayText: place.regularOpeningHours?.weekdayDescriptions ?? [],
    services: proposed ?? DEFAULT_SERVICE_PROPOSALS,
    servicesFromGoogle: proposed !== null,
    permanentlyClosed: place.businessStatus === "CLOSED_PERMANENTLY",
  };
}
