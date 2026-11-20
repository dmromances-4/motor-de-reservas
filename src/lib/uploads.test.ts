import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES, resolveUploadPath, validateImageUpload } from "./uploads";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const gif = new TextEncoder().encode("GIF89a....");
const webp = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50,
]);

describe("validateImageUpload", () => {
  it("acepta PNG, JPG, WEBP y GIF por su firma", () => {
    expect(validateImageUpload(png)).toEqual({ ok: true, ext: "png" });
    expect(validateImageUpload(jpg)).toEqual({ ok: true, ext: "jpg" });
    expect(validateImageUpload(gif)).toEqual({ ok: true, ext: "gif" });
    expect(validateImageUpload(webp)).toEqual({ ok: true, ext: "webp" });
  });

  it("rechaza otros tipos, vacíos y más de 2 MB", () => {
    expect(validateImageUpload(new TextEncoder().encode("<svg></svg>"))).toEqual({
      ok: false,
      error: "INVALID_TYPE",
    });
    expect(validateImageUpload(new Uint8Array())).toEqual({ ok: false, error: "EMPTY" });
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(png);
    expect(validateImageUpload(big)).toEqual({ ok: false, error: "TOO_LARGE" });
  });
});

describe("resolveUploadPath", () => {
  const base = path.resolve("uploads-test");

  it("resuelve rutas válidas dentro del directorio", () => {
    expect(resolveUploadPath(["venue1", "abc-123.png"], base)).toEqual({
      filePath: path.join(base, "venue1", "abc-123.png"),
      ext: "png",
    });
  });

  it("bloquea path traversal y extensiones no permitidas", () => {
    expect(resolveUploadPath(["..", "secret.png"], base)).toBeNull();
    expect(resolveUploadPath(["venue1", "../x.png"], base)).toBeNull();
    expect(resolveUploadPath(["venue1", "a.svg"], base)).toBeNull();
    expect(resolveUploadPath(["a", "b", "c.png"], base)).toBeNull();
  });
});
