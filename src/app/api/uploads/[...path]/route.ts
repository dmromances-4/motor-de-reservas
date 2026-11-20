import { NextRequest, NextResponse } from "next/server";
import { readUpload } from "@/lib/uploads";

type Params = { params: Promise<{ path: string[] }> };

/** Sirve imágenes subidas (públicas: se incrustan en emails). */
export async function GET(_request: NextRequest, { params }: Params) {
  const { path } = await params;
  const file = await readUpload(path);
  if (!file) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Length": String(file.data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
