import { describe, expect, it, vi } from "vitest";
import { importPlacePhotos } from "./google-photos";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const okFetch = vi.fn(async () => new Response(JPEG, { status: 200 })) as unknown as typeof fetch;

describe("importPlacePhotos", () => {
  it("descarga y guarda copias propias en orden", async () => {
    let i = 0;
    const save = vi.fn(async (_v: string, _b: Uint8Array, ext: string) => `/api/uploads/v1/${++i}.${ext}`);
    const getPhotoUri = vi.fn(async (name: string) => ({
      uri: `https://lh3.googleusercontent.com/${name.split("/").pop()}`,
    }));
    const urls = await importPlacePhotos(
      { venueId: "v1", placeId: "ChIJplace", photoNames: ["places/ChIJplace/photos/AAA", "places/ChIJplace/photos/BBB"] },
      { fetchImpl: okFetch, getPhotoUri, save },
    );
    expect(urls).toEqual(["/api/uploads/v1/1.jpg", "/api/uploads/v1/2.jpg"]);
    // Nunca se guardan URLs de Google (ni la clave).
    expect(urls.join()).not.toContain("google");
  });

  it("si un nombre caduca, refresca las fotos y reintenta por posición", async () => {
    const getPhotoUri = vi.fn(async (name: string) =>
      name.endsWith("OLD") ? ({ expired: true } as const) : { uri: "https://lh3.googleusercontent.com/new" },
    );
    const refreshPhotoNames = vi.fn(async () => ["places/ChIJplace/photos/NEW"]);
    const urls = await importPlacePhotos(
      { venueId: "v1", placeId: "ChIJplace", photoNames: ["places/ChIJplace/photos/OLD"] },
      { fetchImpl: okFetch, getPhotoUri, refreshPhotoNames, save: async () => "/api/uploads/v1/x.jpg" },
    );
    expect(refreshPhotoNames).toHaveBeenCalledOnce();
    expect(getPhotoUri).toHaveBeenLastCalledWith("places/ChIJplace/photos/NEW", 1200, okFetch);
    expect(urls).toEqual(["/api/uploads/v1/x.jpg"]);
  });

  it("omite lo que no es imagen y los nombres no válidos", async () => {
    const htmlFetch = vi.fn(async () => new Response("<html>", { status: 200 })) as unknown as typeof fetch;
    const save = vi.fn();
    const urls = await importPlacePhotos(
      { venueId: "v1", placeId: "p", photoNames: ["places/p1/photos/A", "https://evil.example/x.jpg"] },
      { fetchImpl: htmlFetch, getPhotoUri: async () => ({ uri: "https://x/y" }), save },
    );
    expect(urls).toEqual([]);
    expect(save).not.toHaveBeenCalled();
  });

  it("sin clave (getPhotoUri devuelve null) no rompe", async () => {
    const urls = await importPlacePhotos(
      { venueId: "v1", placeId: "p", photoNames: ["places/p1/photos/A"] },
      { fetchImpl: okFetch, getPhotoUri: async () => null, save: async () => "/u.jpg" },
    );
    expect(urls).toEqual([]);
  });

  it("respeta el máximo", async () => {
    const names = Array.from({ length: 10 }, (_, k) => `places/p/photos/P${k}`);
    const urls = await importPlacePhotos(
      { venueId: "v1", placeId: "p", photoNames: names, max: 3 },
      { fetchImpl: okFetch, getPhotoUri: async () => ({ uri: "https://x/y" }), save: async () => "/u.jpg" },
    );
    expect(urls).toHaveLength(3);
  });
});
