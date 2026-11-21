import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { BookingWidget } from "@/components/booking/booking-widget";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ promo?: string; lang?: string; embed?: string; payment?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const venue = await prisma.venue.findUnique({ where: { slug }, select: { name: true } });
  return { title: venue ? `Reservar en ${venue.name}` : "Reservar mesa" };
}

export default async function BookPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { promo, lang, embed, payment } = await searchParams;
  const isEmbed = embed === "1";

  return (
    <main
      className={isEmbed ? "px-2 py-2" : "flex min-h-screen items-center justify-center px-4 py-10"}
      style={{ backgroundColor: isEmbed ? "transparent" : "var(--bg-2)" }}
    >
      <BookingWidget
        slug={slug}
        initialPromoCode={promo ?? ""}
        lang={lang}
        embed={isEmbed}
        paymentStatus={payment}
      />
    </main>
  );
}
