import { describe, expect, it } from "vitest";
import {
  exceptionInputSchema,
  scheduleDayProblem,
  serviceInputSchema,
  weeklyScheduleSchema,
} from "./schedules";

describe("scheduleDayProblem", () => {
  it("un día inactivo siempre es válido", () => {
    expect(scheduleDayProblem({ isActive: false, openTime: "", closeTime: "" })).toBeNull();
  });
  it("acepta servicios que cruzan medianoche", () => {
    expect(scheduleDayProblem({ isActive: true, openTime: "20:00", closeTime: "01:00" })).toBeNull();
  });
  it("rechaza apertura igual al cierre", () => {
    expect(scheduleDayProblem({ isActive: true, openTime: "13:00", closeTime: "13:00" })).toMatch(/coincidir/);
  });
  it("la última reserva debe caer dentro del servicio", () => {
    expect(
      scheduleDayProblem({ isActive: true, openTime: "13:00", closeTime: "16:00", lastBookingTime: "16:30" }),
    ).toMatch(/antes del cierre/);
    expect(
      scheduleDayProblem({ isActive: true, openTime: "20:00", closeTime: "01:00", lastBookingTime: "00:15" }),
    ).toBeNull();
  });
});

describe("weeklyScheduleSchema", () => {
  it("rechaza días repetidos", () => {
    const day = { dayOfWeek: 1, isActive: true, openTime: "13:00", closeTime: "16:00" };
    expect(weeklyScheduleSchema.safeParse([day, day]).success).toBe(false);
  });
  it("normaliza la última hora vacía a null", () => {
    const parsed = weeklyScheduleSchema.parse([
      { dayOfWeek: 2, isActive: true, openTime: "13:00", closeTime: "16:00", lastBookingTime: "" },
    ]);
    expect(parsed[0].lastBookingTime).toBeNull();
  });
  it("el mensaje de error nombra el día", () => {
    const r = weeklyScheduleSchema.safeParse([
      { dayOfWeek: 5, isActive: true, openTime: "13:00", closeTime: "13:10" },
    ]);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toMatch(/^Viernes/);
  });
});

describe("serviceInputSchema", () => {
  it("valida nombre y duración", () => {
    expect(serviceInputSchema.safeParse({ name: "", durationMinutes: 90 }).success).toBe(false);
    expect(serviceInputSchema.safeParse({ name: "Cena", durationMinutes: 5 }).success).toBe(false);
    const ok = serviceInputSchema.parse({ name: " Cena ", durationMinutes: "105", slotIntervalMinutes: null });
    expect(ok).toMatchObject({ name: "Cena", durationMinutes: 105, slotIntervalMinutes: null, isActive: true });
  });
});

describe("exceptionInputSchema", () => {
  it("un horario especial necesita horas", () => {
    expect(exceptionInputSchema.safeParse({ date: "2026-12-24", type: "SPECIAL_HOURS" }).success).toBe(false);
    expect(
      exceptionInputSchema.safeParse({
        date: "2026-12-24",
        type: "SPECIAL_HOURS",
        openTime: "13:00",
        closeTime: "17:00",
      }).success,
    ).toBe(true);
  });
  it("un cierre no necesita horas y limpia campos vacíos", () => {
    const e = exceptionInputSchema.parse({ date: "2026-12-25", type: "HOLIDAY", reason: "", serviceId: "" });
    expect(e.reason).toBeNull();
    expect(e.serviceId).toBeNull();
  });
});
