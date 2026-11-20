import { NextRequest, NextResponse } from "next/server";
import { requireVenueAccess } from "@/lib/auth";
import {
  MAX_UPLOAD_BYTES,
  saveImageUpload,
  validateImageUpload,
} from "@/lib/uploads";

const ERRORS: Record<string, string> = {
  EMPTY: "El archivo está vacío.",
  TOO_LARGE: "La imagen supera el máximo de 2 MB.",
  INVALID_TYPE: "Formato no admitido. Usa PNG, JPG, WEBP o GIF.",
};

/** Sube una imagen del local (multipart: venueId + file). Devuelve { url }. */
export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_UPLOAD_BYTES + 64 * 1024) {
    return NextResponse.json({ error: ERRORS.TOO_LARGE }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formulario no válido." }, { status: 400 });
  }

  const venueId = String(form.get("venueId") ?? "");
  const file = form.get("file");
  if (!venueId || !(file instanceof File)) {
    return NextResponse.json({ error: "Faltan venueId o file." }, { status: 400 });
  }

  try {
    await requireVenueAccess(venueId);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: ERRORS.TOO_LARGE }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateImageUpload(bytes);
  if (!validation.ok) {
    return NextResponse.json({ error: ERRORS[validation.error] }, { status: 400 });
  }

  const url = await saveImageUpload(venueId, bytes, validation.ext);
  return NextResponse.json({ url });
}
