import type { ConsentSource, Prisma } from "@/generated/prisma/client";

/**
 * Consentimiento de comunicaciones comerciales.
 *
 * Se reutilizan los flags por canal existentes (marketingEmail, marketingSms,
 * marketingWhatsapp); "tiene consentimiento" = al menos un canal aceptado.
 * marketingConsentAt / marketingConsentSource registran el último cambio.
 */

export type ConsentFlags = {
  marketingEmail: boolean;
  marketingSms: boolean;
  marketingWhatsapp: boolean;
};

export type MarketingChannel = "EMAIL" | "SMS" | "WHATSAPP";

export const CONSENT_SOURCE_LABELS: Record<ConsentSource, string> = {
  MANUAL: "Manual (equipo)",
  IMPORT: "Importación CSV",
  BOOKING: "Formulario de reserva",
  GUEST: "El propio cliente",
};

export function hasMarketingConsent(flags: ConsentFlags): boolean {
  return flags.marketingEmail || flags.marketingSms || flags.marketingWhatsapp;
}

/** Filtro Prisma "solo con consentimiento". */
export const consentWhere: Prisma.GuestWhereInput = {
  OR: [
    { marketingEmail: true },
    { marketingSms: true },
    { marketingWhatsapp: true },
  ],
};

/** Un cliente solo puede recibir campañas por un canal si dio consentimiento y tiene el dato. */
export function canReceiveCampaign(
  guest: ConsentFlags & { email: string | null; phone: string | null },
  channel: MarketingChannel,
): boolean {
  switch (channel) {
    case "EMAIL":
      return guest.marketingEmail && !!guest.email;
    case "SMS":
      return guest.marketingSms && !!guest.phone;
    case "WHATSAPP":
      return guest.marketingWhatsapp && !!guest.phone;
    default:
      return false;
  }
}

/**
 * Calcula los datos a guardar al cambiar flags de consentimiento: si algún
 * canal cambia, se sella fecha y origen del cambio.
 */
export function consentChangeData(
  previous: ConsentFlags | null,
  next: Partial<ConsentFlags>,
  source: ConsentSource,
  now: Date = new Date(),
): Partial<ConsentFlags> & {
  marketingConsentAt?: Date;
  marketingConsentSource?: ConsentSource;
} {
  const prev: ConsentFlags = previous ?? {
    marketingEmail: false,
    marketingSms: false,
    marketingWhatsapp: false,
  };
  const merged: ConsentFlags = {
    marketingEmail: next.marketingEmail ?? prev.marketingEmail,
    marketingSms: next.marketingSms ?? prev.marketingSms,
    marketingWhatsapp: next.marketingWhatsapp ?? prev.marketingWhatsapp,
  };
  const changed =
    merged.marketingEmail !== prev.marketingEmail ||
    merged.marketingSms !== prev.marketingSms ||
    merged.marketingWhatsapp !== prev.marketingWhatsapp;
  if (!changed) return {};
  return { ...merged, marketingConsentAt: now, marketingConsentSource: source };
}
