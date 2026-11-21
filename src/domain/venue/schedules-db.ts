/**
 * Servicios, horario semanal, excepciones y bloqueos en base de datos.
 * Reutilizable desde ajustes y desde el onboarding: valida con los esquemas de
 * `schedules.ts` y comprueba siempre que el servicio pertenece al local.
 */
import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  blockInputSchema,
  exceptionInputSchema,
  serviceInputSchema,
  weeklyScheduleSchema,
  type BlockInput,
  type ExceptionInput,
  type ScheduleDayInput,
  type ServiceInput,
} from "./schedules";

type Db = PrismaClient | Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

// ---------------------------------------------------------------------------
// Lectura

export async function listServicesWithSchedules(venueId: string, db: Db = prisma) {
  return db.service.findMany({
    where: { venueId },
    include: { schedules: { orderBy: { dayOfWeek: "asc" } } },
    orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

/** Excepciones y bloqueos entre dos fechas (YYYY-MM-DD, ambas incluidas). */
export async function listCalendarEntries(venueId: string, from: string, to: string, db: Db = prisma) {
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T00:00:00.000Z`);
  const endExclusive = new Date(end.getTime() + 24 * 3600 * 1000);
  const [exceptions, blocks] = await Promise.all([
    db.closureException.findMany({
      where: { venueId, date: { gte: start, lte: end } },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    db.availabilityBlock.findMany({
      where: { venueId, startTime: { lt: endExclusive }, endTime: { gt: start } },
      orderBy: { startTime: "asc" },
    }),
  ]);
  return { exceptions, blocks };
}

// ---------------------------------------------------------------------------
// Escritura

async function assertService(venueId: string, serviceId: string, db: Db) {
  const service = await db.service.findFirst({ where: { id: serviceId, venueId } });
  if (!service) throw new Error("SERVICE_NOT_FOUND");
  return service;
}

export async function createService(
  venueId: string,
  input: ServiceInput,
  days: ScheduleDayInput[] = [],
  db: Db = prisma,
) {
  const data = serviceInputSchema.parse(input);
  const schedule = weeklyScheduleSchema.parse(days);
  const last = await db.service.findFirst({ where: { venueId }, orderBy: { sortOrder: "desc" } });
  return db.service.create({
    data: {
      venueId,
      ...data,
      sortOrder: (last?.sortOrder ?? -1) + 1,
      schedules: {
        create: schedule.map((d) => ({
          dayOfWeek: d.dayOfWeek,
          openTime: d.openTime,
          closeTime: d.closeTime,
          lastBookingTime: d.lastBookingTime,
          isActive: d.isActive,
        })),
      },
    },
    include: { schedules: true },
  });
}

export async function updateService(venueId: string, serviceId: string, input: ServiceInput, db: Db = prisma) {
  await assertService(venueId, serviceId, db);
  const data = serviceInputSchema.parse(input);
  return db.service.update({ where: { id: serviceId }, data });
}

/** Sustituye el horario semanal: los días que no vienen quedan inactivos. */
export async function saveWeeklySchedule(
  venueId: string,
  serviceId: string,
  days: ScheduleDayInput[],
  db: Db = prisma,
) {
  await assertService(venueId, serviceId, db);
  const schedule = weeklyScheduleSchema.parse(days);
  const given = new Set(schedule.map((d) => d.dayOfWeek));
  for (const day of schedule) {
    await db.serviceSchedule.upsert({
      where: { serviceId_dayOfWeek: { serviceId, dayOfWeek: day.dayOfWeek } },
      create: {
        serviceId,
        dayOfWeek: day.dayOfWeek,
        openTime: day.openTime,
        closeTime: day.closeTime,
        lastBookingTime: day.lastBookingTime,
        isActive: day.isActive,
      },
      update: {
        openTime: day.openTime,
        closeTime: day.closeTime,
        lastBookingTime: day.lastBookingTime,
        isActive: day.isActive,
      },
    });
  }
  await db.serviceSchedule.updateMany({
    where: { serviceId, dayOfWeek: { notIn: [...given] } },
    data: { isActive: false },
  });
}

export async function reorderServices(venueId: string, orderedIds: string[], db: Db = prisma) {
  const services = await db.service.findMany({ where: { venueId }, select: { id: true } });
  const own = new Set(services.map((s) => s.id));
  if (!orderedIds.every((id) => own.has(id))) throw new Error("SERVICE_NOT_FOUND");
  for (const [index, id] of orderedIds.entries()) {
    await db.service.update({ where: { id }, data: { sortOrder: index } });
  }
}

/**
 * Borra un servicio. Si tiene reservas o lista de espera se archiva
 * (isActive=false) para no perder el histórico. Devuelve lo que se hizo.
 */
export async function deleteService(
  venueId: string,
  serviceId: string,
  db: Db = prisma,
): Promise<"deleted" | "archived"> {
  await assertService(venueId, serviceId, db);
  const [reservations, waitlist] = await Promise.all([
    db.reservation.count({ where: { serviceId } }),
    db.waitlistEntry.count({ where: { serviceId } }),
  ]);
  if (reservations > 0 || waitlist > 0) {
    await db.service.update({ where: { id: serviceId }, data: { isActive: false } });
    return "archived";
  }
  await db.availabilityBlock.deleteMany({ where: { serviceId } });
  await db.service.delete({ where: { id: serviceId } });
  return "deleted";
}

export async function createException(venueId: string, input: ExceptionInput, db: Db = prisma) {
  const data = exceptionInputSchema.parse(input);
  if (data.serviceId) await assertService(venueId, data.serviceId, db);
  return db.closureException.create({
    data: { venueId, ...data, date: new Date(`${data.date}T00:00:00.000Z`) },
  });
}

export async function updateException(venueId: string, id: string, input: ExceptionInput, db: Db = prisma) {
  const existing = await db.closureException.findFirst({ where: { id, venueId } });
  if (!existing) throw new Error("EXCEPTION_NOT_FOUND");
  const data = exceptionInputSchema.parse(input);
  if (data.serviceId) await assertService(venueId, data.serviceId, db);
  return db.closureException.update({
    where: { id },
    data: { ...data, date: new Date(`${data.date}T00:00:00.000Z`) },
  });
}

export async function deleteException(venueId: string, id: string, db: Db = prisma) {
  const { count } = await db.closureException.deleteMany({ where: { id, venueId } });
  if (!count) throw new Error("EXCEPTION_NOT_FOUND");
}


/** Bloquea una franja horaria (no se ofrecen slots que la pisen, en ningún canal). */
export async function createAvailabilityBlock(
  venueId: string,
  timezone: string,
  input: BlockInput,
  db: Db = prisma,
) {
  const { parseTimeOnDate } = await import("@/domain/availability/engine");
  const data = blockInputSchema.parse(input);
  if (data.serviceId) await assertService(venueId, data.serviceId, db);
  const startTime = parseTimeOnDate(data.date, data.startTime, timezone);
  let endTime = parseTimeOnDate(data.date, data.endTime, timezone);
  if (endTime <= startTime) endTime = new Date(endTime.getTime() + 24 * 3600 * 1000);
  return db.availabilityBlock.create({
    data: { venueId, serviceId: data.serviceId, reason: data.reason, startTime, endTime },
  });
}

export async function deleteAvailabilityBlock(venueId: string, id: string, db: Db = prisma) {
  const { count } = await db.availabilityBlock.deleteMany({ where: { id, venueId } });
  if (!count) throw new Error("BLOCK_NOT_FOUND");
}
