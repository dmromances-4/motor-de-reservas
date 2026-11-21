/**
 * Servicios (turnos), horario semanal y calendario de excepciones de un local.
 * Funciones de dominio reutilizables desde ajustes y desde el onboarding: los
 * esquemas validan la entrada y las funciones de escritura comprueban siempre
 * que el servicio pertenece al local.
 */
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { EXCEPTION_TYPES, TIME_RE, timeToMinutes } from "@/domain/availability/rules";

type Db = PrismaClient | Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

export const DAY_LABELS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const DAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
/** Orden de la semana en España (lunes primero). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const SERVICE_COLORS = ["#0ea5e9", "#f97316", "#8b5cf6", "#10b981", "#ef4444", "#eab308"];

/** Plantillas para crear servicios rápido (onboarding y ajustes). */
export const SERVICE_PRESETS = [
  { key: "lunch", name: "Comida", openTime: "13:00", closeTime: "16:00", lastBookingTime: "15:00", durationMinutes: 90, color: "#f97316" },
  { key: "dinner", name: "Cena", openTime: "20:00", closeTime: "23:30", lastBookingTime: "22:30", durationMinutes: 105, color: "#8b5cf6" },
  { key: "brunch", name: "Brunch", openTime: "10:00", closeTime: "13:00", lastBookingTime: "12:00", durationMinutes: 90, color: "#eab308" },
] as const;

const time = z.string().regex(TIME_RE, "Hora no válida (HH:MM)");
const optionalTime = z
  .union([time, z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

export const serviceInputSchema = z.object({
  name: z.string().trim().min(1, "El servicio necesita un nombre").max(40, "Nombre demasiado largo"),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(15, "La duración mínima es 15 min")
    .max(600, "La duración máxima es 600 min"),
  slotIntervalMinutes: z
    .union([z.coerce.number().int().min(5, "Intervalo mínimo 5 min").max(120, "Intervalo máximo 120 min"), z.null()])
    .optional()
    .transform((v) => v ?? null),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color no válido")
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  isActive: z.boolean().default(true),
});
export type ServiceInput = z.input<typeof serviceInputSchema>;

export const scheduleDaySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isActive: z.boolean(),
    openTime: time,
    closeTime: time,
    lastBookingTime: optionalTime,
  })
  .superRefine((day, ctx) => {
    const problem = scheduleDayProblem(day);
    if (problem) ctx.addIssue({ code: "custom", message: `${DAY_LABELS[day.dayOfWeek]}: ${problem}` });
  });
export type ScheduleDayInput = z.input<typeof scheduleDaySchema>;

export const weeklyScheduleSchema = z
  .array(scheduleDaySchema)
  .max(7)
  .refine((days) => new Set(days.map((d) => d.dayOfWeek)).size === days.length, {
    message: "Hay días repetidos",
  });

/** Minutos desde la apertura (los servicios pueden cruzar medianoche). */
function minutesFromOpen(open: string, value: string): number {
  const diff = timeToMinutes(value) - timeToMinutes(open);
  return diff < 0 ? diff + 24 * 60 : diff;
}

/** Problema de un día del horario semanal (null = correcto). */
export function scheduleDayProblem(day: {
  isActive: boolean;
  openTime: string;
  closeTime: string;
  lastBookingTime?: string | null;
}): string | null {
  if (!day.isActive) return null;
  if (!TIME_RE.test(day.openTime) || !TIME_RE.test(day.closeTime)) return "hora no válida";
  if (day.openTime === day.closeTime) return "la apertura y el cierre no pueden coincidir";
  const span = minutesFromOpen(day.openTime, day.closeTime);
  if (span < 30) return "el servicio debe durar al menos 30 minutos";
  if (day.lastBookingTime) {
    if (!TIME_RE.test(day.lastBookingTime)) return "última hora de reserva no válida";
    const last = minutesFromOpen(day.openTime, day.lastBookingTime);
    if (last > span) return "la última reserva debe ser antes del cierre";
  }
  return null;
}

export const exceptionInputSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida"),
    type: z.enum(EXCEPTION_TYPES),
    serviceId: z
      .string()
      .nullable()
      .optional()
      .transform((v) => v || null),
    reason: z
      .string()
      .trim()
      .max(120, "Motivo demasiado largo")
      .nullable()
      .optional()
      .transform((v) => v || null),
    openTime: optionalTime,
    closeTime: optionalTime,
    lastBookingTime: optionalTime,
    closesOnline: z.boolean().default(false),
  })
  .superRefine((e, ctx) => {
    if (e.type === "SPECIAL_HOURS") {
      if (!e.openTime || !e.closeTime) {
        ctx.addIssue({ code: "custom", message: "Indica el horario especial (apertura y cierre)" });
        return;
      }
    }
    if (e.openTime || e.closeTime) {
      if (!e.openTime || !e.closeTime) {
        ctx.addIssue({ code: "custom", message: "Indica apertura y cierre" });
        return;
      }
      const problem = scheduleDayProblem({
        isActive: true,
        openTime: e.openTime,
        closeTime: e.closeTime,
        lastBookingTime: e.lastBookingTime,
      });
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    }
  });
export type ExceptionInput = z.input<typeof exceptionInputSchema>;

export const EXCEPTION_LABELS: Record<(typeof EXCEPTION_TYPES)[number], string> = {
  CLOSED: "Cierre",
  HOLIDAY: "Festivo",
  SPECIAL_HOURS: "Horario especial",
  EVENT: "Evento",
};

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Datos no válidos";
}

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

export const blockInputSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida"),
    startTime: time,
    endTime: time,
    serviceId: z
      .string()
      .nullable()
      .optional()
      .transform((v) => v || null),
    reason: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .optional()
      .transform((v) => v || null),
  })
  .refine((b) => b.startTime !== b.endTime, { message: "El bloqueo necesita una franja" });
export type BlockInput = z.input<typeof blockInputSchema>;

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
