/**
 * Reglas de disponibilidad y políticas de reserva configurables por el local.
 * Validación (zod) + escritura. El cálculo lo hace `availability/engine.ts`.
 */
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { parseDurationRules, validateDurationRules } from "@/domain/availability/rules";
import { GUARANTEE_MODES } from "@/domain/payments/guarantee";

type Db = PrismaClient | Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

const optionalPositiveInt = (max: number, label: string) =>
  z
    .union([z.coerce.number().int().min(1, `${label}: mínimo 1`).max(max, `${label}: máximo ${max}`), z.null()])
    .optional()
    .transform((v) => v ?? null);

export const durationRuleSchema = z.object({
  minParty: z.coerce.number().int().min(1, "El tramo debe empezar en 1 o más"),
  maxParty: z
    .union([z.coerce.number().int().min(1), z.null()])
    .optional()
    .transform((v) => v ?? null),
  minutes: z.coerce
    .number()
    .int()
    .min(15, "Duración mínima 15 min")
    .max(600, "Duración máxima 600 min"),
});

export const serviceCapacitySchema = z.object({
  serviceId: z.string().min(1),
  maxCoversPerService: optionalPositiveInt(2000, "Aforo del turno"),
  maxCoversPerSlot: optionalPositiveInt(500, "Cubiertos por franja"),
  maxReservationsPerSlot: optionalPositiveInt(200, "Reservas por franja"),
});

export const availabilityRulesSchema = z
  .object({
    capacityMode: z.enum(["simple", "tables"]),
    totalCapacity: z.coerce.number().int().min(1, "El aforo debe ser al menos 1").max(5000),
    slotIntervalMinutes: z.coerce.number().int().min(5, "Intervalo mínimo 5 min").max(120),
    bufferMinutes: z.coerce.number().int().min(0).max(120, "Margen máximo 120 min"),
    maxPartySize: z.coerce.number().int().min(1).max(50, "Máximo 50 comensales"),
    maxOnlinePartySize: optionalPositiveInt(50, "Máximo online"),
    minAdvanceMinutes: z.coerce.number().int().min(0).max(14 * 24 * 60, "Antelación mínima: hasta 14 días"),
    maxAdvanceDays: z.coerce.number().int().min(1, "Antelación máxima: al menos 1 día").max(730),
    walkInReservedCovers: z.coerce.number().int().min(0).max(5000),
    waitlistEnabled: z.boolean(),
    durationRules: z.array(durationRuleSchema).max(10),
    services: z.array(serviceCapacitySchema),
    /** Mesas que NO se ofrecen online (walk-in/teléfono). */
    walkInTableIds: z.array(z.string()),
  })
  .superRefine((r, ctx) => {
    if (r.maxOnlinePartySize !== null && r.maxOnlinePartySize > r.maxPartySize) {
      ctx.addIssue({ code: "custom", message: "El máximo online no puede superar el máximo del local" });
    }
    if (r.walkInReservedCovers >= r.totalCapacity && r.capacityMode === "simple") {
      ctx.addIssue({ code: "custom", message: "Los cubiertos para walk-in deben ser menos que el aforo total" });
    }
    if (r.minAdvanceMinutes >= r.maxAdvanceDays * 24 * 60) {
      ctx.addIssue({ code: "custom", message: "La antelación mínima debe ser menor que la máxima" });
    }
    for (const problem of validateDurationRules(r.durationRules.map((d) => ({ ...d })))) {
      ctx.addIssue({ code: "custom", message: problem });
    }
    for (const s of r.services) {
      if (
        s.maxCoversPerSlot !== null &&
        s.maxCoversPerService !== null &&
        s.maxCoversPerSlot > s.maxCoversPerService
      ) {
        ctx.addIssue({ code: "custom", message: "Los cubiertos por franja no pueden superar el aforo del turno" });
      }
    }
  });
export type AvailabilityRulesInput = z.input<typeof availabilityRulesSchema>;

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

// ---------------------------------------------------------------------------
// Políticas y depósitos

export const policiesSchema = z
  .object({
    cancellationHours: z.coerce.number().int().min(0).max(24 * 14, "Máximo 14 días"),
    guaranteeMode: z.enum(GUARANTEE_MODES),
    depositPerPersonCents: z.coerce.number().int().min(0).max(100_000, "Depósito máximo 1.000 € por persona"),
    guaranteeMinPartySize: z
      .union([z.coerce.number().int().min(1).max(50), z.null()])
      .optional()
      .transform((v) => v ?? null),
    guaranteeDates: z
      .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida"))
      .max(60, "Máximo 60 fechas")
      .transform((dates) => [...new Set(dates)].sort()),
    noShowFeeCents: z.coerce.number().int().min(0).max(100_000, "Penalización máxima 1.000 € por persona"),
    termsText: z
      .string()
      .trim()
      .max(2000, "Las condiciones no pueden superar 2.000 caracteres")
      .nullable()
      .optional()
      .transform((v) => v || null),
    /** Depósito fijo del marketplace (flujo antiguo, en céntimos). */
    depositAmountCents: z.coerce.number().int().min(0).max(100_000),
  })
  .superRefine((p, ctx) => {
    if (p.guaranteeMode === "DEPOSIT" && p.depositPerPersonCents <= 0) {
      ctx.addIssue({ code: "custom", message: "Indica el importe del depósito por persona" });
    }
    if (p.guaranteeMode === "CARD" && p.noShowFeeCents <= 0) {
      ctx.addIssue({ code: "custom", message: "Con garantía de tarjeta indica la penalización por no-show" });
    }
  });
export type PoliciesInput = z.input<typeof policiesSchema>;

export async function updatePolicies(venueId: string, input: PoliciesInput, db: Db = prisma) {
  const data = policiesSchema.parse(input);
  await db.venue.update({ where: { id: venueId }, data });
}
