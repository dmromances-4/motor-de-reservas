import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HelpGuide } from "@/components/site/help/help-guide";
import { findHelpGuideBySlug, getHelpPack, helpAlternates, helpPath } from "@/content/help";
import { BRAND_NAME } from "@/lib/brand";
import { SITE_LOCALES, SITE_LOCALE_LABELS, toSiteLocale } from "@/lib/i18n/site";

export const dynamicParams = false;

/** Cada idioma tiene sus propios slugs (p. ej. /ajuda/primers-passos, /es/ayuda/primeros-pasos). */
export function generateStaticParams({ params }: { params: { lang: string } }) {
  if (!(SITE_LOCALES as readonly string[]).includes(params.lang)) return [];
  return getHelpPack(toSiteLocale(params.lang)).guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/ajuda/[slug]">): Promise<Metadata> {
  const { lang: raw, slug } = await params;
  const lang = toSiteLocale(raw);
  const guide = findHelpGuideBySlug(lang, slug);
  if (!guide) return {};
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: helpPath(lang, guide.id), languages: helpAlternates(guide.id) },
    openGraph: {
      title: `${guide.title} · ${BRAND_NAME}`,
      description: guide.description,
      url: helpPath(lang, guide.id),
      siteName: BRAND_NAME,
      locale: SITE_LOCALE_LABELS[lang].og,
      type: "article",
    },
  };
}

export default async function HelpGuidePage({ params }: PageProps<"/[lang]/ajuda/[slug]">) {
  const { lang: raw, slug } = await params;
  const lang = toSiteLocale(raw);
  const guide = findHelpGuideBySlug(lang, slug);
  if (!guide) notFound();
  return <HelpGuide lang={lang} guide={guide} />;
}
