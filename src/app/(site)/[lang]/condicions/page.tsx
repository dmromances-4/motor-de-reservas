import type { Metadata } from "next";
import { LegalDocument } from "@/components/site/legal-document";
import { getLegalDoc } from "@/content/legal";
import { languageAlternates, localePath, toSiteLocale } from "@/lib/i18n/site";

const PAGE = "condicions" as const;

export async function generateMetadata({ params }: PageProps<"/[lang]/condicions">): Promise<Metadata> {
  const lang = toSiteLocale((await params).lang);
  const doc = getLegalDoc(lang, PAGE);
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: localePath(lang, `/${PAGE}`), languages: languageAlternates(`/${PAGE}`) },
  };
}

export default async function Page({ params }: PageProps<"/[lang]/condicions">) {
  const lang = toSiteLocale((await params).lang);
  return <LegalDocument lang={lang} page={PAGE} />;
}
