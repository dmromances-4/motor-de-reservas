import { NextRequest, NextResponse } from "next/server";
import { clientIpFromHeaders } from "@/lib/security-log";
import { rateLimit } from "@/lib/rate-limit";
import { unsubscribeGuest } from "@/domain/marketing/unsubscribe";

/**
 * Baja en un clic (RFC 8058): los gestores de correo (Gmail, Yahoo, Apple
 * Mail) hacen POST a la URL de la cabecera List-Unsubscribe con el cuerpo
 * "List-Unsubscribe=One-Click". Sin login ni confirmación.
 */
export async function POST(request: NextRequest) {
  const ip = clientIpFromHeaders(request.headers);
  if (!rateLimit(`unsubscribe:ip:${ip}`, 60, 60 * 60 * 1000).success) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const token = request.nextUrl.searchParams.get("token") ?? undefined;
  const result = await unsubscribeGuest({ token, via: "one-click" });
  if (!result.ok) return NextResponse.json({ error: "INVALID_TOKEN" }, { status: 400 });
  return NextResponse.json({ ok: true });
}

/** Si alguien abre la URL de la cabecera en el navegador, va a la página con confirmación. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  return NextResponse.redirect(new URL(`/baja/${encodeURIComponent(token)}`, request.nextUrl.origin));
}
