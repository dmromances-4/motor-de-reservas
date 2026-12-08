import { getSiteDictionary } from "@/content/site";
import { toSiteLocale } from "@/lib/i18n/site";
import { OG_SIZE, renderOgImage } from "@/lib/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Taula Plena";

export default async function Image({ params }: { params: Promise<{ lang: string }> }) {
  const t = getSiteDictionary(toSiteLocale((await params).lang));
  return renderOgImage({
    headline: `${t.hero.title} ${t.hero.titleAccent}`,
    sub: t.footer.tagline,
    tag: t.hero.trust[0],
  });
}
