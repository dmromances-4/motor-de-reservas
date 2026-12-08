import type { MetadataRoute } from "next";
import { appBaseUrl } from "@/lib/google";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = appBaseUrl().replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Panel, cuentas, enlaces privados y API: nada que indexar.
        disallow: [
          "/dashboard",
          "/account",
          "/onboarding",
          "/api/",
          "/r/",
          "/baja/",
          "/invite/",
          "/verify-email",
          "/reset-password",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
