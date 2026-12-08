import type { Metadata } from "next";
import { HelpIndex } from "@/components/site/help/help-index";
import { getHelpPack, helpAlternates, helpPath } from "@/content/help";
import { BRAND_NAME } from "@/lib/brand";
import { SITE_LOCALE_LABELS, toSiteLocale } from "@/lib/i18n/site";

/**
 * Centro de ayuda. URL pública: /ajuda (ca), /es/ayuda, /en/help; las dos
 * últimas se reescriben a esta carpeta en next.config.ts.
 */
export async function generateMetadata({ params }: PageProps<"/[lang]/ajuda">): Promise<Metadata> {
  const lang = toSiteLocale((await params).lang);
  const { chrome } = getHelpPack(lang);
  return {
    title: chrome.metaTitle,
    description: chrome.metaDescription,
    alternates: { canonical: helpPath(lang), languages: helpAlternates() },
    openGraph: {
      title: `${chrome.metaTitle} · ${BRAND_NAME}`,
      description: chrome.metaDescription,
      url: helpPath(lang),
      siteName: BRAND_NAME,
      locale: SITE_LOCALE_LABELS[lang].og,
      type: "website",
    },
  };
}

export default async function HelpIndexPage({ params }: PageProps<"/[lang]/ajuda">) {
  const lang = toSiteLocale((await params).lang);
  return <HelpIndex lang={lang} />;
}
