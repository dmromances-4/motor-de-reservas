/**
 * Servicios (turnos), horario semanal y calendario de excepciones: esquemas y
 * constantes puros (usables en cliente). La lectura/escritura en base de datos
 * está en `schedules-db.ts` (reutilizable desde ajustes y onboarding).
 */
import { z } from "zod";
import { EXCEPTION_TYPES, TIME_RE, timeToMinutes } from "@/domain/availability/rules";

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
