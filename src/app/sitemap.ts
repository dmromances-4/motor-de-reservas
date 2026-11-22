import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { appBaseUrl } from "@/lib/google";
import { SITE_LOCALES, LEGAL_PAGES, languageAlternates, localePath } from "@/lib/i18n/site";
import { HELP_GUIDE_IDS, helpAlternates, helpPath, type HelpGuideId } from "@/content/help";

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

  // Centro de ayuda: cada idioma con su propio slug.
  const help = (id: HelpGuideId | undefined, priority: number) =>
    SITE_LOCALES.map((lang) => ({
      url: abs(helpPath(lang, id)),
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority,
      alternates: {
        languages: Object.fromEntries(Object.entries(helpAlternates(id)).map(([k, v]) => [k, abs(v)])),
      },
    }));

  return [
    ...localized("/", 1, "weekly"),
    ...help(undefined, 0.6),
    ...HELP_GUIDE_IDS.flatMap((id) => help(id, 0.5)),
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
