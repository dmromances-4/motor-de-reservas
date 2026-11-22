/**
 * Kit de lanzamiento del último paso: enlace público, códigos para la web, QR
 * imprimible y pasos para el botón "Reservar" de la ficha de Google.
 */
import QRCode from "qrcode";
import { buildEmbedSnippets, type EmbedSnippets } from "@/domain/widget/config";

export type LaunchKit = {
  bookUrl: string;
  snippets: EmbedSnippets;
  /** QR en SVG (nítido al imprimir) y en PNG (para descargar). */
  qrSvg: string;
  qrPng: string;
};

export async function buildLaunchKit(baseUrl: string, slug: string, color?: string): Promise<LaunchKit> {
  const snippets = buildEmbedSnippets(baseUrl, slug, { color });
  const bookUrl = snippets.directUrl;
  const qrUrl = `${bookUrl}${bookUrl.includes("?") ? "&" : "?"}utm_source=qr`;
  const [qrSvg, qrPng] = await Promise.all([
    QRCode.toString(qrUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M" }),
    QRCode.toDataURL(qrUrl, { width: 1024, margin: 2, errorCorrectionLevel: "M" }),
  ]);
  return { bookUrl, snippets, qrSvg, qrPng };
}

export { GOOGLE_BOOKING_STEPS } from "./launch-kit-steps";
