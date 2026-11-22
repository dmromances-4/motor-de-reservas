import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { LegalDocument } from "@/components/site/legal-document";
import { getLegalDoc } from "@/content/legal";
import { languageAlternates, localePath, toSiteLocale, type SiteLocale } from "@/lib/i18n/site";

/**
 * Política de privacidad. Sin parámetros: la de Taula Plena (web, contacto,
 * cuentas de restaurantes y reservas como encargado). Con `?local=<slug>`
 * (enlace del widget de reservas) nombra al restaurante como responsable del
 * tratamiento y Taula Plena como encargado.
 */

type Props = PageProps<"/[lang]/privacidad">;

const PHONE_LABEL: Record<SiteLocale, string> = { ca: "telèfon", es: "teléfono", en: "phone" };

async function findVenue(local: unknown) {
  if (typeof local !== "string" || !local || local.length > 120) return null;
  return prisma.venue
    .findUnique({ where: { slug: local }, select: { name: true, address: true, city: true, phone: true } })
    .catch(() => null);
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const lang = toSiteLocale((await params).lang);
  const { local } = await searchParams;
  const doc = getLegalDoc(lang, "privacidad", { venue: Boolean(local) });
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: localePath(lang, "/privacidad"), languages: languageAlternates("/privacidad") },
    // La versión de cada restaurante no se indexa (la canónica es la general).
    robots: local ? { index: false, follow: true } : undefined,
  };
}

export default async function PrivacyPage({ params, searchParams }: Props) {
  const lang = toSiteLocale((await params).lang);
  const { local } = await searchParams;
  const venue = await findVenue(local);
  const details = venue
    ? [
        venue.address ? `, ${venue.address}` : "",
        venue.city ? ` (${venue.city})` : "",
        venue.phone ? `, ${PHONE_LABEL[lang]} ${venue.phone}` : "",
      ].join("")
    : "";
  return (
    <LegalDocument
      lang={lang}
      page="privacidad"
      venue={venue ? { name: venue.name, details } : null}
      query={venue && typeof local === "string" ? `?local=${encodeURIComponent(local)}` : ""}
    />
  );
}
