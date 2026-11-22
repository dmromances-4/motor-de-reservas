import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Dos layouts raíz ((app) y (site)/[lang]): 404 global para URLs sin ruta.
  experimental: { globalNotFound: true },
  // Web pública (landing + legales) en catalán por defecto sin prefijo:
  // "/" y "/condicions" se sirven desde src/app/(site)/[lang] con lang=ca.
  async redirects() {
    return [
      { source: "/ca", destination: "/", permanent: true },
      // La imagen OG en catalán se sirve en /ca/opengraph-image-…: no redirigir.
      { source: "/ca/:path((?!opengraph-image).+)", destination: "/:path", permanent: true },
    ];
  },
  async rewrites() {
    return [
      { source: "/", destination: "/ca" },
      { source: "/:page(avis-legal|condicions|encarregat-tractament|privacidad)", destination: "/ca/:page" },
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
