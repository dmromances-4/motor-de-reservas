/**
 * Places API (New) para el alta de locales: autocompletado, detalles completos
 * y fotos. Todo server-side con GOOGLE_MAPS_API_KEY: la clave nunca llega al
 * navegador ni se guarda en la base de datos.
 *
 * Sin clave, todas las funciones devuelven null/[] y el asistente ofrece el
 * alta manual.
 */
import { hasServerMapsKey, serverMapsKey } from "@/lib/google";

/** Respuesta (parcial) de Places API (New) `GET /v1/places/{id}`. */
export type PlacesApiPlace = {
  id?: string;
  displayName?: { text?: string; languageCode?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  addressComponents?: Array<{
    longText?: string;
    shortText?: string;
    types?: string[];
  }>;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  priceRange?: {
    startPrice?: { currencyCode?: string; units?: string | number };
    endPrice?: { currencyCode?: string; units?: string | number };
  };
  primaryType?: string;
  types?: string[];
  regularOpeningHours?: {
    weekdayDescriptions?: string[];
    periods?: unknown;
  };
  photos?: Array<{
    name?: string;
    widthPx?: number;
    heightPx?: number;
    authorAttributions?: Array<{ displayName?: string; uri?: string }>;
  }>;
  editorialSummary?: { text?: string };
  outdoorSeating?: boolean;
  servesVegetarianFood?: boolean;
  goodForChildren?: boolean;
  allowsDogs?: boolean;
  businessStatus?: string;
};

/** Campos que pide el alta (una sola consulta de detalles por local importado). */
export const PLACE_IMPORT_FIELDS = [
  "id",
  "displayName",
  "formattedAddress",
  "addressComponents",
  "nationalPhoneNumber",
  "internationalPhoneNumber",
  "websiteUri",
  "googleMapsUri",
  "location",
  "rating",
  "userRatingCount",
  "priceLevel",
  "priceRange",
  "primaryType",
  "types",
  "regularOpeningHours",
  "photos",
  "editorialSummary",
  "outdoorSeating",
  "servesVegetarianFood",
  "goodForChildren",
  "allowsDogs",
  "businessStatus",
] as const;

export type PlacesFetch = typeof fetch;

/**
 * Detalles en bruto. `sessionToken` cierra la sesión de autocompletado
 * (Google factura búsqueda + selección como una sola sesión).
 */
export async function fetchPlaceRaw(
  placeId: string,
  options: {
    sessionToken?: string;
    fields?: readonly string[];
    languageCode?: string;
    fetchImpl?: PlacesFetch;
  } = {},
): Promise<PlacesApiPlace | null> {
  if (!hasServerMapsKey() || !/^[A-Za-z0-9_-]{8,300}$/.test(placeId)) return null;

  const url = new URL(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
  );
  url.searchParams.set("languageCode", options.languageCode ?? "es");
  if (options.sessionToken) url.searchParams.set("sessionToken", options.sessionToken);

  try {
    const res = await (options.fetchImpl ?? fetch)(url, {
      cache: "no-store",
      headers: {
        "X-Goog-Api-Key": serverMapsKey,
        "X-Goog-FieldMask": (options.fields ?? PLACE_IMPORT_FIELDS).join(","),
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as PlacesApiPlace;
  } catch {
    return null;
  }
}

export type PlaceSuggestion = {
  placeId: string;
  /** Nombre del local ("Casa Lucio"). */
  mainText: string;
  /** Resto de la dirección ("Calle de la Cava Baja, 35, Madrid, España"). */
  secondaryText: string;
  types: string[];
};

/** Extrae las sugerencias de lugares de una respuesta de `places:autocomplete`. */
export function parseAutocompleteResponse(data: unknown): PlaceSuggestion[] {
  const suggestions = (data as { suggestions?: unknown[] } | null)?.suggestions;
  if (!Array.isArray(suggestions)) return [];
  const out: PlaceSuggestion[] = [];
  for (const raw of suggestions) {
    const p = (raw as {
      placePrediction?: {
        placeId?: string;
        text?: { text?: string };
        structuredFormat?: {
          mainText?: { text?: string };
          secondaryText?: { text?: string };
        };
        types?: string[];
      };
    } | null)?.placePrediction;
    if (!p?.placeId) continue;
    out.push({
      placeId: p.placeId,
      mainText: p.structuredFormat?.mainText?.text ?? p.text?.text ?? "",
      secondaryText: p.structuredFormat?.secondaryText?.text ?? "",
      types: p.types ?? [],
    });
  }
  return out;
}

/** Tipos primarios que ofrece el buscador del alta (Places admite hasta 5). */
const AUTOCOMPLETE_TYPES = ["restaurant", "bar", "cafe", "food", "night_club"];

/** Autocompletado de locales. Devuelve [] si no hay clave o Google falla. */
export async function autocompletePlaces(
  input: string,
  options: {
    sessionToken?: string;
    languageCode?: string;
    regionCode?: string;
    fetchImpl?: PlacesFetch;
  } = {},
): Promise<PlaceSuggestion[]> {
  const query = input.trim();
  if (!hasServerMapsKey() || query.length < 2) return [];
  try {
    const res = await (options.fetchImpl ?? fetch)(
      "https://places.googleapis.com/v1/places:autocomplete",
      {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": serverMapsKey,
        },
        body: JSON.stringify({
          input: query.slice(0, 120),
          includedPrimaryTypes: AUTOCOMPLETE_TYPES,
          languageCode: options.languageCode ?? "es",
          regionCode: options.regionCode ?? "es",
          ...(options.sessionToken ? { sessionToken: options.sessionToken } : {}),
        }),
      },
    );
    if (!res.ok) return [];
    return parseAutocompleteResponse(await res.json());
  } catch {
    return [];
  }
}

const PHOTO_NAME = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

export function isPlacePhotoName(value: unknown): value is string {
  return typeof value === "string" && PHOTO_NAME.test(value);
}

/**
 * URL temporal (googleusercontent) de una foto de Places, pedida con
 * `skipHttpRedirect` para no exponer la clave. Los nombres de foto caducan: si
 * Google responde 400/404 devuelve `{ expired: true }` y el llamante debe
 * refrescarlos con una consulta de detalles (solo el campo `photos`).
 */
export async function fetchPlacePhotoUri(
  photoName: string,
  maxWidthPx = 1200,
  fetchImpl: PlacesFetch = fetch,
): Promise<{ uri: string } | { expired: true } | null> {
  if (!hasServerMapsKey() || !isPlacePhotoName(photoName)) return null;
  const url = new URL(`https://places.googleapis.com/v1/${photoName}/media`);
  url.searchParams.set("maxWidthPx", String(maxWidthPx));
  url.searchParams.set("skipHttpRedirect", "true");
  try {
    const res = await fetchImpl(url, {
      cache: "no-store",
      headers: { "X-Goog-Api-Key": serverMapsKey },
    });
    if (res.status === 400 || res.status === 404) return { expired: true };
    if (!res.ok) return null;
    const data = (await res.json()) as { photoUri?: string };
    return data.photoUri ? { uri: data.photoUri } : null;
  } catch {
    return null;
  }
}
