import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { getSettingsAccess, type SettingsAccess } from "@/lib/settings-access";

export type SettingsContext = {
  venue: { id: string; slug: string; name: string; timezone: string; currency: string };
  access: SettingsAccess;
};

/** Local activo + permisos del usuario, compartido por el layout y las páginas de ajustes. */
export const getSettingsContext = cache(async (): Promise<SettingsContext | null> => {
  const venueId = await getActiveVenueId();
  if (!venueId) return null;
  const [venue, access] = await Promise.all([
    prisma.venue.findUnique({
      where: { id: venueId },
      select: { id: true, slug: true, name: true, timezone: true, currency: true },
    }),
    getSettingsAccess(venueId),
  ]);
  if (!venue) return null;
  return { venue, access };
});
