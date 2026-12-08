import type { Metadata, Viewport } from "next";
import { DM_Sans, Inter } from "next/font/google";
import { AuthSessionProvider } from "@/components/providers/session-provider";
import { BRAND_NAME } from "@/lib/brand";
import { appBaseUrl } from "@/lib/google";
import "../globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const dmSans = DM_Sans({
  variable: "--font-dmsans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(appBaseUrl()),
  title: { default: BRAND_NAME, template: `%s · ${BRAND_NAME}` },
  description:
    "Reservas directas sin comisiones, menos no-shows y la sala bajo control. El sistema de reservas para restaurantes.",
  applicationName: BRAND_NAME,
  openGraph: { siteName: BRAND_NAME, type: "website", locale: "es_ES" },
  // PWA instalable (necesario para Web Push en iOS 16.4+).
  appleWebApp: {
    capable: true,
    title: BRAND_NAME,
    statusBarStyle: "default",
  },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#1a1a2e",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${inter.variable} ${dmSans.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AuthSessionProvider>{children}</AuthSessionProvider>
      </body>
    </html>
  );
}
