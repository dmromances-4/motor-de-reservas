import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { DM_Sans, Inter } from "next/font/google";
import { BRAND_NAME } from "@/lib/brand";
import { appBaseUrl } from "@/lib/google";
import { SITE_LOCALES, isSiteLocale } from "@/lib/i18n/site";
import "../../globals.css";

/**
 * Layout raíz de la web pública (landing y textos legales): /, /es, /en y
 * sus páginas legales. El resto de la app usa src/app/(app)/layout.tsx.
 */

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const dmSans = DM_Sans({ variable: "--font-dmsans", subsets: ["latin"], display: "swap" });

export const dynamicParams = false;

export function generateStaticParams() {
  return SITE_LOCALES.map((lang) => ({ lang }));
}

export const metadata: Metadata = {
  metadataBase: new URL(appBaseUrl()),
  title: { default: BRAND_NAME, template: `%s · ${BRAND_NAME}` },
  applicationName: BRAND_NAME,
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#1a1a2e",
};

export default async function SiteRootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isSiteLocale(lang)) notFound();
  return (
    <html lang={lang} data-scroll-behavior="smooth" className={`${inter.variable} ${dmSans.variable} h-full scroll-smooth antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
