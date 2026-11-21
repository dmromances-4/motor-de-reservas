import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { ACTIVE_RESERVATION_STATUSES } from "@/domain/reservations/status";
import { getDayBounds } from "./engine";
import {
  parseDurationRules,
  resolveDayExceptions,
  type BookingChannel,
} from "./rules";
import type { AvailabilityInput } from "./types";

type DbClient = PrismaClient | Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

export async function buildAvailabilityInput(
  params: {
    venueId: string;
    date: string;
    partySize: number;
    serviceId?: string;
    excludeReservationId?: string;
    /**
     * "online" (por defecto) aplica las reglas de reserva online: antelación,
     * tamaño máx. online, control de entradas, aforo por turno, mesas solo
     * walk-in y eventos que cierran online. "staff" = solo aforo físico.
     */
    channel?: BookingChannel;
    /** Instante de referencia (tests); por defecto ahora. */
    now?: Date;
  },
  db: DbClient = prisma,
): Promise<AvailabilityInput | null> {
  const channel = params.channel ?? "online";
  const dayDate = new Date(`${params.date}T00:00:00.000Z`);

  const venue = await db.venue.findUnique({
    where: { id: params.venueId },
    include: {
      services: {
        where: { isActive: true },
        include: { schedules: true },
        orderBy: { sortOrder: "asc" },
      },
      closureExceptions: { where: { date: dayDate } },
      availabilityBlocks: true,
      zones: { include: { tables: true, combinations: true } },
    },
  });

  if (!venue || !venue.isActive) return null;

  const service =
    venue.services.find((s) => s.id === params.serviceId) ??
    venue.services[0];

  if (!service) return null;

  const day = resolveDayExceptions(
    venue.closureExceptions.map((e) => ({
      type: e.type,
      serviceId: e.serviceId,
      openTime: e.openTime,
      closeTime: e.closeTime,
      lastBookingTime: e.lastBookingTime,
      closesOnline: e.closesOnline,
    })),
    service.id,
  );
  const isClosed = day.closed || (channel === "online" && day.closedOnline);

  const { start, end } = getDayBounds(params.date, venue.timezone);

  const reservations = await db.reservation.findMany({
    where: {
      venueId: params.venueId,
      serviceId: service.id,
      dateTime: { gte: start, lt: end },
      status: { in: [...ACTIVE_RESERVATION_STATUSES] },
      ...(params.excludeReservationId
        ? { id: { not: params.excludeReservationId } }
        : {}),
    },
    include: { tables: { select: { tableId: true } } },
  });

  const blocks = venue.availabilityBlocks.filter(
    (b) =>
      (!b.serviceId || b.serviceId === service.id) &&
      b.endTime > start &&
      b.startTime < end,
  );

  const tables =
    venue.capacityMode === "tables"
      ? venue.zones.flatMap((z) => z.tables)
      : undefined;
  const combinations =
    venue.capacityMode === "tables"
      ? venue.zones.flatMap((z) => z.combinations)
      : undefined;

  return {
    date: params.date,
    partySize: params.partySize,
    isClosed,
    scheduleOverride: day.override,
    durationRules: parseDurationRules(venue.durationRules),
    online:
      channel === "online"
        ? {
            now: params.now ?? new Date(),
            minAdvanceMinutes: venue.minAdvanceMinutes,
            maxAdvanceDays: venue.maxAdvanceDays,
            maxOnlinePartySize: venue.maxOnlinePartySize,
            walkInReservedCovers: venue.walkInReservedCovers,
          }
        : undefined,
    venue: {
      timezone: venue.timezone,
      capacityMode: venue.capacityMode as "simple" | "tables",
      totalCapacity: venue.totalCapacity,
      slotIntervalMinutes: venue.slotIntervalMinutes,
      bufferMinutes: venue.bufferMinutes,
      maxPartySize: venue.maxPartySize,
    },
    service: {
      id: service.id,
      durationMinutes: service.durationMinutes,
      schedules: service.schedules,
      slotIntervalMinutes: service.slotIntervalMinutes,
      maxCoversPerService: service.maxCoversPerService,
      maxCoversPerSlot: service.maxCoversPerSlot,
      maxReservationsPerSlot: service.maxReservationsPerSlot,
    },
    existingReservations: reservations.map((r) => ({
      id: r.id,
      dateTime: r.dateTime,
      partySize: r.partySize,
      durationMinutes: r.durationMinutes,
      status: r.status,
      tableIds: r.tables.map((t) => t.tableId),
    })),
    blocks: blocks.map((b) => ({
      startTime: b.startTime,
      endTime: b.endTime,
    })),
    tables: tables?.map((t) => ({
      id: t.id,
      minCapacity: t.minCapacity,
      maxCapacity: t.maxCapacity,
      status: t.status,
      onlineBookable: t.onlineBookable,
    })),
    combinations: combinations?.map((c) => ({
      id: c.id,
      tableIds: c.tableIds,
      minCapacity: c.minCapacity,
      maxCapacity: c.maxCapacity,
    })),
  };
}
