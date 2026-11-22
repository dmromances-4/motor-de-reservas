import { describe, expect, it } from "vitest";
import { reservationsDayRange } from "./day-range";

const TZ = "Europe/Madrid";
const inRange = (d: Date, r: { start: Date; end: Date }) => d >= r.start && d < r.end;

describe("reservationsDayRange", () => {
  // Reserva el 23/11 a las 00:30 de Madrid = 22/11 23:30 UTC.
  const at0030 = new Date("2026-11-22T23:30:00Z");

  it("una reserva a las 00:30 de Madrid cae en su día local, no en el de UTC", () => {
    const day23 = reservationsDayRange({ date: "2026-11-23", now: new Date(), timezone: TZ });
    const day22 = reservationsDayRange({ date: "2026-11-22", now: new Date(), timezone: TZ });
    expect(inRange(at0030, day23)).toBe(true);
    expect(inRange(at0030, day22)).toBe(false);
    expect(day23.start.toISOString()).toBe("2026-11-22T23:00:00.000Z");
    expect(day23.end.toISOString()).toBe("2026-11-23T23:00:00.000Z");
  });

  it("«hoy» es el día del local aunque en UTC (servidor) aún sea ayer", () => {
    const now = new Date("2026-11-22T23:45:00Z"); // 00:45 del 23 en Madrid
    const r = reservationsDayRange({ now, timezone: TZ });
    expect(r.today).toBe("2026-11-23");
    expect(r.selectedDate).toBe("2026-11-23");
    expect(r.isToday).toBe(true);
    expect(inRange(at0030, r)).toBe(true);
  });

  it("ignora fechas inválidas y usa hoy", () => {
    const now = new Date("2026-06-01T10:00:00Z");
    expect(reservationsDayRange({ date: "2026-02-30", now, timezone: TZ }).selectedDate).toBe("2026-06-01");
    expect(reservationsDayRange({ date: "basura", now, timezone: TZ }).isToday).toBe(true);
    expect(reservationsDayRange({ date: "2026-06-02", now, timezone: TZ }).isToday).toBe(false);
  });

  it("los días con cambio de hora duran 23 o 25 horas", () => {
    const spring = reservationsDayRange({ date: "2026-03-29", now: new Date(), timezone: TZ });
    const autumn = reservationsDayRange({ date: "2026-10-25", now: new Date(), timezone: TZ });
    expect((spring.end.getTime() - spring.start.getTime()) / 3_600_000).toBe(23);
    expect((autumn.end.getTime() - autumn.start.getTime()) / 3_600_000).toBe(25);
  });
});
