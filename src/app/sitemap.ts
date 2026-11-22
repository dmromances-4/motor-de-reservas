import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { appBaseUrl } from "@/lib/google";
import { SITE_LOCALES, LEGAL_PAGES, languageAlternates, localePath } from "@/lib/i18n/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = appBaseUrl().replace(/\/$/, "");
  const abs = (path: string) => `${baseUrl}${path === "/" ? "" : path}` || baseUrl;

  let venues: Array<{ slug: string; updatedAt: Date }> = [];
  try {
    venues = await prisma.venue.findMany({
      where: { isListedOnMarketplace: true, isActive: true },
      select: { slug: true, updatedAt: true },
    });
  } catch {
    // Build-time or offline: static entries only
  }

  // Web pública en ca / es / en, cada URL con sus alternativas hreflang.
  const localized = (path: string, priority: number, changeFrequency: "weekly" | "yearly") =>
    SITE_LOCALES.map((lang) => ({
      url: abs(localePath(lang, path)),
      lastModified: new Date(),
      changeFrequency,
      priority,
      alternates: {
        languages: Object.fromEntries(
          Object.entries(languageAlternates(path)).map(([k, v]) => [k, abs(v)]),
        ),
      },
    }));

  return [
    ...localized("/", 1, "weekly"),
    ...LEGAL_PAGES.flatMap((p) => localized(`/${p}`, 0.3, "yearly")),
    {
      url: `${baseUrl}/explore`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...venues.map((v) => ({
      url: `${baseUrl}/venues/${v.slug}`,
      lastModified: v.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
