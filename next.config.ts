import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Dos layouts raíz ((app) y (site)/[lang]): 404 global para URLs sin ruta.
  experimental: { globalNotFound: true },
  // Web pública (landing + legales) en catalán por defecto sin prefijo:
  // "/" y "/condicions" se sirven desde src/app/(site)/[lang] con lang=ca.
  async redirects() {
    return [
      // Dominio canónico: taulaplena.com. www y el dominio antiguo redirigen,
      // salvo los webhooks (Stripe no sigue redirecciones en un POST).
      {
        source: "/:path((?!api/webhooks/).*)",
        has: [{ type: "host", value: "www.taulaplena.com" }],
        destination: "https://taulaplena.com/:path",
        permanent: true,
      },
      {
        source: "/:path((?!api/webhooks/).*)",
        has: [{ type: "host", value: "reservas.malesinfluencies.com" }],
        destination: "https://taulaplena.com/:path",
        permanent: true,
      },
      { source: "/ca", destination: "/", permanent: true },
      // La imagen OG en catalán se sirve en /ca/opengraph-image-…: no redirigir.
      { source: "/ca/:path((?!opengraph-image).+)", destination: "/:path", permanent: true },
      // Centro de ayuda: la carpeta es [lang]/ajuda, pero cada idioma tiene su URL.
      { source: "/es/ajuda", destination: "/es/ayuda", permanent: true },
      { source: "/es/ajuda/:slug", destination: "/es/ayuda/:slug", permanent: true },
      { source: "/en/ajuda", destination: "/en/help", permanent: true },
      { source: "/en/ajuda/:slug", destination: "/en/help/:slug", permanent: true },
    ];
  },
  async rewrites() {
    return [
      { source: "/", destination: "/ca" },
      { source: "/:page(avis-legal|condicions|encarregat-tractament|privacidad)", destination: "/ca/:page" },
      { source: "/ajuda", destination: "/ca/ajuda" },
      { source: "/ajuda/:slug", destination: "/ca/ajuda/:slug" },
      { source: "/es/ayuda", destination: "/es/ajuda" },
      { source: "/es/ayuda/:slug", destination: "/es/ajuda/:slug" },
      { source: "/en/help", destination: "/en/ajuda" },
      { source: "/en/help/:slug", destination: "/en/ajuda/:slug" },
    ];
  },
  async headers() {
    return [
      {
        // Service worker de push: siempre fresco (también tras Cloudflare).
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: "/" },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600" }],
      },
    ];
  },
};

export default nextConfig;
