import { prisma } from "@/lib/prisma";
import {
  resolveWidgetConfig,
  widgetSettingsSchema,
  type WidgetConfig,
  type WidgetSettingsInput,
} from "./config";

export async function getWidgetConfig(venueId: string): Promise<WidgetConfig | null> {
  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    select: { primaryColor: true, logoUrl: true, language: true, widgetSettings: true },
  });
  if (!venue) return null;
  return resolveWidgetConfig(venue, venue.widgetSettings);
}

export async function saveWidgetConfig(venueId: string, input: WidgetSettingsInput) {
  const { primaryColor, logoUrl, ...settings } = widgetSettingsSchema.parse(input);
  await prisma.$transaction([
    prisma.venue.update({ where: { id: venueId }, data: { primaryColor, logoUrl } }),
    prisma.venueWidgetSettings.upsert({
      where: { venueId },
      create: { venueId, ...settings },
      update: settings,
    }),
  ]);
}

/**
 * Datos públicos del local para el widget: configuración visual, reglas online
 * visibles (tamaño máx., antelación) y políticas (cancelación, garantía,
 * condiciones). No expone nada interno.
 */
export async function getPublicWidgetVenue(slug: string) {
  const venue = await prisma.venue.findUnique({
    where: { slug },
    include: {
      widgetSettings: true,
      services: {
        where: { isActive: true },
        select: { id: true, name: true, durationMinutes: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!venue || !venue.isActive) return null;

  const widget = resolveWidgetConfig(venue, venue.widgetSettings);
  const policy = {
    guaranteeMode: venue.guaranteeMode,
    depositPerPersonCents: venue.depositPerPersonCents,
    guaranteeMinPartySize: venue.guaranteeMinPartySize,
    guaranteeDates: venue.guaranteeDates,
    noShowFeeCents: venue.noShowFeeCents,
  };
  return {
    id: venue.id,
    slug: venue.slug,
    name: venue.name,
    address: venue.address,
    phone: venue.phone,
    timezone: venue.timezone,
    currency: venue.currency,
    primaryColor: widget.primaryColor,
    logoUrl: venue.logoUrl,
    coverImageUrl: venue.coverImageUrl,
    maxPartySize: venue.maxPartySize,
    maxOnlinePartySize: Math.min(venue.maxOnlinePartySize ?? venue.maxPartySize, venue.maxPartySize),
    maxAdvanceDays: venue.maxAdvanceDays,
    minAdvanceMinutes: venue.minAdvanceMinutes,
    cancellationHours: venue.cancellationHours,
    depositRequired: venue.depositRequired,
    agentChatEnabled: venue.agentChatEnabled,
    isListedOnMarketplace: venue.isListedOnMarketplace,
    cuisineTypes: venue.cuisineTypes,
    averageTicketRange: venue.averageTicketRange,
    city: venue.city,
    waitlistEnabled: venue.waitlistEnabled,
    termsText: venue.termsText,
    policy,
    widget,
    services: venue.services,
  };
}
export type PublicWidgetVenue = NonNullable<Awaited<ReturnType<typeof getPublicWidgetVenue>>>;

