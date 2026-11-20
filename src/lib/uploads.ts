import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Almacenamiento de imágenes en disco (no hay storage externo en el proyecto).
 * Directorio configurable con UPLOADS_DIR (por defecto ./uploads) y servido por
 * GET /api/uploads/[...path].
 */

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export const IMAGE_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
} as const;

export type ImageExt = keyof typeof IMAGE_TYPES;

export function uploadsDir(): string {
  return path.resolve(process.env.UPLOADS_DIR || "./uploads");
}

/** Detecta el tipo real por la firma (magic bytes), sin fiarse del Content-Type. */
export function detectImageType(bytes: Uint8Array): ImageExt | null {
  const startsWith = (sig: number[], offset = 0) =>
    bytes.length >= offset + sig.length &&
    sig.every((b, i) => bytes[offset + i] === b);

  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith([0xff, 0xd8, 0xff])) return "jpg";
  if (startsWith([0x47, 0x49, 0x46, 0x38])) return "gif"; // GIF8
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return "webp"; // RIFF....WEBP
  }
  return null;
}

export type UploadValidation =
  | { ok: true; ext: ImageExt }
  | { ok: false; error: "EMPTY" | "TOO_LARGE" | "INVALID_TYPE" };

export function validateImageUpload(bytes: Uint8Array): UploadValidation {
  if (bytes.length === 0) return { ok: false, error: "EMPTY" };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: "TOO_LARGE" };
  const ext = detectImageType(bytes);
  if (!ext) return { ok: false, error: "INVALID_TYPE" };
  return { ok: true, ext };
}

const SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;
const FILE = /^[A-Za-z0-9_-]{1,64}\.(png|jpg|webp|gif)$/;

/** Valida la ruta pedida (venueId/archivo.ext) y la resuelve dentro de UPLOADS_DIR. */
export function resolveUploadPath(
  segments: string[],
  baseDir: string = uploadsDir(),
): { filePath: string; ext: ImageExt } | null {
  if (segments.length !== 2) return null;
  const [dir, file] = segments;
  if (!SEGMENT.test(dir) || !FILE.test(file)) return null;
  const filePath = path.resolve(baseDir, dir, file);
  if (!filePath.startsWith(path.resolve(baseDir) + path.sep)) return null;
  const ext = file.split(".").pop() as ImageExt;
  return { filePath, ext };
}

export async function saveImageUpload(
  ownerId: string,
  bytes: Uint8Array,
  ext: ImageExt,
): Promise<string> {
  if (!SEGMENT.test(ownerId)) throw new Error("INVALID_OWNER");
  const name = `${randomUUID()}.${ext}`;
  const dir = path.join(uploadsDir(), ownerId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);
  return `/api/uploads/${ownerId}/${name}`;
}

export async function readUpload(segments: string[]) {
  const resolved = resolveUploadPath(segments);
  if (!resolved) return null;
  try {
    const data = await readFile(resolved.filePath);
    return { data, contentType: IMAGE_TYPES[resolved.ext] };
  } catch {
    return null;
  }
}
