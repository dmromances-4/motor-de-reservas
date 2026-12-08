import type { Metadata } from "next";
import Link from "next/link";
import { DM_Sans, Inter } from "next/font/google";
import { Wordmark } from "@/components/ui/wordmark";
import "./globals.css";

/** 404 para URLs que no coinciden con ninguna ruta (hay dos layouts raíz). */

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const dmSans = DM_Sans({ variable: "--font-dmsans", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "404 · Taula Plena",
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <html lang="ca" className={`${inter.variable} ${dmSans.variable} h-full antialiased`}>
      <body className="flex min-h-full items-center justify-center px-4">
        <main className="max-w-md py-16 text-center">
          <Link href="/" className="inline-block">
            <Wordmark />
          </Link>
          <h1 className="font-display mt-10 text-3xl font-semibold text-[var(--ink)]">
            Aquesta pàgina no existeix
          </h1>
          <p className="mt-3 text-[var(--muted)]">
            <span lang="es">Esta página no existe.</span> · <span lang="en">This page doesn&apos;t exist.</span>
          </p>
          <Link
            href="/"
            className="mt-8 inline-flex h-11 items-center rounded-full bg-[var(--ink)] px-6 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
          >
            Taula Plena
          </Link>
        </main>
      </body>
    </html>
  );
}
