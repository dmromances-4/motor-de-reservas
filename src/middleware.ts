import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const PUBLIC_ACCOUNT_PATHS = ["/account/login", "/account/signup"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/restaurants/")) {
    const slug = pathname.slice("/restaurants/".length);
    return NextResponse.redirect(
      new URL(`/venues/${slug}${request.nextUrl.search}`, request.url),
    );
  }

  if (pathname.startsWith("/api/restaurants/")) {
    const rest = pathname.slice("/api/restaurants/".length);
    return NextResponse.redirect(
      new URL(`/api/venues/${rest}${request.nextUrl.search}`, request.url),
    );
  }

  // Detrás de un proxy/túnel (Cloudflare, Caddy) la app recibe HTTP aunque el
  // navegador use HTTPS: Auth.js emite la cookie "__Secure-authjs.session-token"
  // y getToken debe buscar ese nombre, no el de HTTP.
  const secureCookie =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:" ||
    (process.env.AUTH_URL ?? "").startsWith("https://");
  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
    secureCookie,
  });

  if (pathname.startsWith("/account")) {
    if (PUBLIC_ACCOUNT_PATHS.some((p) => pathname.startsWith(p))) {
      return NextResponse.next();
    }
    if (!token) {
      const loginUrl = new URL("/account/login", request.nextUrl.origin);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (token.accountType && token.accountType !== "DINER") {
      return NextResponse.redirect(new URL("/dashboard", request.nextUrl.origin));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/dashboard")) {
    if (!token) {
      const loginUrl = new URL("/login", request.nextUrl.origin);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (token.accountType === "DINER") {
      return NextResponse.redirect(new URL("/account", request.nextUrl.origin));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/account/:path*",
    "/restaurants/:path*",
    "/api/restaurants/:path*",
  ],
};
