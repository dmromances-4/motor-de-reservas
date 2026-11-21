/**
 * Fotos de Google Places → copias propias en UPLOADS_DIR.
 *
 * Los nombres de foto de Places caducan y cada descarga consume cuota, así que
 * no se guardan URLs de Google (y menos con la clave dentro): al importar se
 * descargan una sola vez y se sirven desde /api/uploads. Si un nombre ha
 * caducado se piden de nuevo los `photos` del local (consulta barata, solo ese
 * campo) y se reintenta por posición.
 */
import { fetchPlacePhotoUri, fetchPlaceRaw, isPlacePhotoName, type PlacesFetch } from "@/lib/google-places";
import { saveImageUpload, validateImageUpload, type ImageExt } from "@/lib/uploads";

export type PhotoDeps = {
  fetchImpl?: PlacesFetch;
  getPhotoUri?: typeof fetchPlacePhotoUri;
  refreshPhotoNames?: (placeId: string) => Promise<string[]>;
  save?: (ownerId: string, bytes: Uint8Array, ext: ImageExt) => Promise<string>;
};

async function defaultRefresh(placeId: string, fetchImpl?: PlacesFetch): Promise<string[]> {
  const place = await fetchPlaceRaw(placeId, { fields: ["photos"], fetchImpl });
  return (place?.photos ?? []).map((p) => p.name).filter(isPlacePhotoName);
}

async function download(uri: string, fetchImpl: PlacesFetch): Promise<Uint8Array | null> {
  try {
    const res = await fetchImpl(uri, { cache: "no-store" });
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

/**
 * Descarga hasta `max` fotos y devuelve las URLs locales (/api/uploads/…) en
 * el mismo orden. Las que fallan se omiten: nunca lanza.
 */
export async function importPlacePhotos(
  input: { venueId: string; placeId: string; photoNames: string[]; max?: number },
  deps: PhotoDeps = {},
): Promise<string[]> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const getUri = deps.getPhotoUri ?? fetchPlacePhotoUri;
  const refresh = deps.refreshPhotoNames ?? ((id: string) => defaultRefresh(id, fetchImpl));
  const save = deps.save ?? saveImageUpload;
  const names = input.photoNames.filter(isPlacePhotoName).slice(0, input.max ?? 6);
  let refreshed: string[] | null = null;
  const urls: string[] = [];

  for (const [index, name] of names.entries()) {
    let result = await getUri(name, 1200, fetchImpl);
    if (result && "expired" in result) {
      refreshed ??= await refresh(input.placeId).catch(() => []);
      const fresh = refreshed[index];
      result = fresh ? await getUri(fresh, 1200, fetchImpl) : null;
    }
    if (!result || "expired" in result) continue;
    const bytes = await download(result.uri, fetchImpl);
    if (!bytes) continue;
    const valid = validateImageUpload(bytes);
    if (!valid.ok) continue;
    try {
      urls.push(await save(input.venueId, bytes, valid.ext));
    } catch {
      // Disco lleno o sin permisos: seguimos con las demás.
    }
  }
  return urls;
}
