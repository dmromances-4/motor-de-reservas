"use client";

import { LiveFloorMap } from "@/components/floor-plan/live-floor-map";
import type { LiveFloor } from "@/domain/floor-plan/floor-plan-service";

/**
 * Pestaña "Mapa" de la vista Host: el mismo mapa en vivo que
 * /dashboard/floor-plan (estados, walk-ins, asignar y cambiar de mesa).
 */
export function HostFloorMap({
  venueId,
  venueSlug,
  initial,
  canEdit,
}: {
  venueId: string;
  venueSlug: string;
  initial: LiveFloor;
  canEdit?: boolean;
}) {
  return (
    <LiveFloorMap
      venueId={venueId}
      venueSlug={venueSlug}
      initial={initial}
      canEdit={canEdit}
      showLegend={false}
    />
  );
}
