/** Lectura y escritura de reglas de disponibilidad y políticas del local. */
import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { parseDurationRules } from "@/domain/availability/rules";
import {
  availabilityRulesSchema,
  policiesSchema,
  type AvailabilityRulesInput,
  type PoliciesInput,
} from "./booking-rules";

type Db = PrismaClient | Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

export async function getAvailabilityRules(venueId: string, db: Db = prisma) {
  const venue = await db.venue.findUnique({
    where: { id: venueId },
    include: {
      services: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      zones: { include: { tables: { orderBy: { name: "asc" } } }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!venue) return null;
  return {
    capacityMode: venue.capacityMode as "simple" | "tables",
    totalCapacity: venue.totalCapacity,
    slotIntervalMinutes: venue.slotIntervalMinutes,
    bufferMinutes: venue.bufferMinutes,
    maxPartySize: venue.maxPartySize,
    maxOnlinePartySize: venue.maxOnlinePartySize,
    minAdvanceMinutes: venue.minAdvanceMinutes,
    maxAdvanceDays: venue.maxAdvanceDays,
    walkInReservedCovers: venue.walkInReservedCovers,
    waitlistEnabled: venue.waitlistEnabled,
    durationRules: parseDurationRules(venue.durationRules),
    services: venue.services.map((s) => ({
      serviceId: s.id,
      name: s.name,
      color: s.color,
      durationMinutes: s.durationMinutes,
      maxCoversPerService: s.maxCoversPerService,
      maxCoversPerSlot: s.maxCoversPerSlot,
      maxReservationsPerSlot: s.maxReservationsPerSlot,
    })),
    zones: venue.zones.map((z) => ({
      id: z.id,
      name: z.name,
      tables: z.tables.map((t) => ({
        id: t.id,
        name: t.name,
        minCapacity: t.minCapacity,
        maxCapacity: t.maxCapacity,
        onlineBookable: t.onlineBookable,
      })),
    })),
  };
}
export type AvailabilityRulesView = NonNullable<Awaited<ReturnType<typeof getAvailabilityRules>>>;

export async function updateAvailabilityRules(venueId: string, input: AvailabilityRulesInput, db: Db = prisma) {
  const data = availabilityRulesSchema.parse(input);

  const services = await db.service.findMany({ where: { venueId }, select: { id: true } });
  const ownServices = new Set(services.map((s) => s.id));
  if (!data.services.every((s) => ownServices.has(s.serviceId))) throw new Error("SERVICE_NOT_FOUND");

  const tables = await db.table.findMany({ where: { zone: { venueId } }, select: { id: true } });
  const ownTables = new Set(tables.map((t) => t.id));
  if (!data.walkInTableIds.every((id) => ownTables.has(id))) throw new Error("TABLE_NOT_FOUND");

  await db.venue.update({
    where: { id: venueId },
    data: {
      capacityMode: data.capacityMode,
      totalCapacity: data.totalCapacity,
      slotIntervalMinutes: data.slotIntervalMinutes,
      bufferMinutes: data.bufferMinutes,
      maxPartySize: data.maxPartySize,
      maxOnlinePartySize: data.maxOnlinePartySize,
      minAdvanceMinutes: data.minAdvanceMinutes,
      maxAdvanceDays: data.maxAdvanceDays,
      walkInReservedCovers: data.walkInReservedCovers,
      waitlistEnabled: data.waitlistEnabled,
      durationRules: [...data.durationRules].sort((a, b) => a.minParty - b.minParty),
    },
  });

  for (const s of data.services) {
    await db.service.update({
      where: { id: s.serviceId },
      data: {
        maxCoversPerService: s.maxCoversPerService,
        maxCoversPerSlot: s.maxCoversPerSlot,
        maxReservationsPerSlot: s.maxReservationsPerSlot,
      },
    });
  }

  if (ownTables.size) {
    const walkIn = new Set(data.walkInTableIds);
    await db.table.updateMany({
      where: { id: { in: [...ownTables].filter((id) => walkIn.has(id)) } },
      data: { onlineBookable: false },
    });
    await db.table.updateMany({
      where: { id: { in: [...ownTables].filter((id) => !walkIn.has(id)) } },
      data: { onlineBookable: true },
    });
  }
}

export async function updatePolicies(venueId: string, input: PoliciesInput, db: Db = prisma) {
  const data = policiesSchema.parse(input);
  await db.venue.update({ where: { id: venueId }, data });
}
