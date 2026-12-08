import { OG_SIZE, renderOgImage } from "@/lib/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Taula Plena";

export default function Image() {
  return renderOgImage({
    headline: "El comedor lleno. Las sillas, ocupadas.",
    sub: "Reservas directas, sin comisiones y sin no-shows.",
    tag: "Taula Plena",
  });
}
