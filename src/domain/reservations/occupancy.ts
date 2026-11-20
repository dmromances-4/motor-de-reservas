import {
  IN_HOUSE_STATUSES,
  NOT_COMING_STATUSES,
  isActiveStatus,
} from "@/domain/reservations/status";

export type OccupancyService = {
  id: string;
  name: string;
  sortOrder?: number;
  /** ¿Tiene horario activo hoy? Si no, solo aparece si tiene reservas. */
  openToday?: boolean;
};

export type OccupancyReservation = {
  serviceId: string;
  partySize: number;
  status: string;
  tableIds?: string[];
};

export type OccupancyTable = {
  id: string;
  maxCapacity: number;
  status?: string;
};

export type ServiceOccupancy = {
  serviceId: string;
  serviceName: string;
  /** Pax de reservas que siguen contando (todo salvo canceladas y no-show). */
  reservedPax: number;
  /** Pax físicamente en el local (llegados o sentados). */
  inHousePax: number;
  reservationCount: number;
  /** Aforo del turno: capacidad del local o suma de mesas no bloqueadas. */
  capacity: number;
  /** Mesas distintas retenidas ahora por reservas activas del turno
   *  (una mesa liberada ya no cuenta). */
  occupiedTables: number;
  totalTables: number;
};

const notComing = new Set<string>(NOT_COMING_STATUSES);
const inHouse = new Set<string>(IN_HOUSE_STATUSES);

/**
 * Cabecera de ocupación por turno de la vista host:
 * pax reservados / aforo y mesas ocupadas / total para cada servicio del día.
 */
export function computeServiceOccupancy(params: {
  services: OccupancyService[];
  reservations: OccupancyReservation[];
  capacityMode: "simple" | "tables" | string;
  totalCapacity: number;
  tables: OccupancyTable[];
}): ServiceOccupancy[] {
  const usableTables = params.tables.filter((t) => t.status !== "BLOCKED");
  const tablesCapacity = usableTables.reduce((s, t) => s + t.maxCapacity, 0);
  const capacity =
    params.capacityMode === "tables" && usableTables.length > 0
      ? tablesCapacity
      : params.totalCapacity;

  const byService = new Map<string, OccupancyReservation[]>();
  for (const r of params.reservations) {
    const list = byService.get(r.serviceId) ?? [];
    list.push(r);
    byService.set(r.serviceId, list);
  }

  return [...params.services]
    .filter((s) => s.openToday !== false || byService.has(s.id))
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((service) => {
      const counted = (byService.get(service.id) ?? []).filter(
        (r) => !notComing.has(r.status),
      );
      const tableIds = new Set<string>();
      for (const r of counted) {
        if (isActiveStatus(r.status)) r.tableIds?.forEach((id) => tableIds.add(id));
      }

      return {
        serviceId: service.id,
        serviceName: service.name,
        reservedPax: counted.reduce((s, r) => s + r.partySize, 0),
        inHousePax: counted
          .filter((r) => inHouse.has(r.status))
          .reduce((s, r) => s + r.partySize, 0),
        reservationCount: counted.length,
        capacity,
        occupiedTables: tableIds.size,
        totalTables: params.tables.length,
      };
    });
}
