import { describe, expect, it } from "vitest";
import { computeTableLiveState, formatDuration } from "./live-state";

const now = new Date("2026-11-21T21:00:00Z");
const at = (hhmm: string) => new Date(`2026-11-21T${hhmm}:00Z`);

function res(id: string, status: string, time: string, extra: { seatedAt?: Date; durationMinutes?: number } = {}) {
  return {
    id,
    status,
    dateTime: at(time),
    durationMinutes: extra.durationMinutes ?? 90,
    seatedAt: extra.seatedAt ?? null,
  };
}

describe("computeTableLiveState", () => {
  it("mesa libre sin reservas", () => {
    const s = computeTableLiveState({ blocked: false, reservations: [], now, bufferMinutes: 15 });
    expect(s.state).toBe("FREE");
    expect(s.current).toBeUndefined();
    expect(s.upcomingCount).toBe(0);
  });

  it("sentados: ocupada, con minutos desde que se sentaron y la siguiente", () => {
    const s = computeTableLiveState({
      blocked: false,
      reservations: [
        res("a", "SEATED", "20:30", { seatedAt: at("20:35") }),
        res("b", "CONFIRMED", "22:30"),
      ],
      now,
      bufferMinutes: 15,
    });
    expect(s.state).toBe("OCCUPIED");
    expect(s.current?.id).toBe("a");
    expect(s.seatedMinutes).toBe(25);
    expect(s.overtime).toBe(false);
    expect(s.next?.id).toBe("b");
    expect(s.upcomingCount).toBe(2);
  });

  it("marca sobretiempo cuando superan la duración prevista", () => {
    const s = computeTableLiveState({
      blocked: false,
      reservations: [res("a", "SEATED", "19:00", { seatedAt: at("19:05") })],
      now,
      bufferMinutes: 15,
    });
    expect(s.overtime).toBe(true);
  });

  it("reserva inminente reclama la mesa; si pasa la cortesía se ve como tarde", () => {
    const soon = computeTableLiveState({
      blocked: false,
      reservations: [res("a", "CONFIRMED", "21:20")],
      now,
      bufferMinutes: 15,
    });
    expect(soon.state).toBe("RESERVED");
    expect(soon.current?.displayStatus).toBe("CONFIRMED");

    const late = computeTableLiveState({
      blocked: false,
      reservations: [res("a", "CONFIRMED", "20:30")],
      now,
      bufferMinutes: 15,
    });
    expect(late.current?.displayStatus).toBe("LATE");
  });

  it("una reserva lejana no ocupa la mesa pero aparece como siguiente", () => {
    const s = computeTableLiveState({
      blocked: false,
      reservations: [res("a", "CONFIRMED", "23:00")],
      now,
      bufferMinutes: 15,
    });
    expect(s.state).toBe("FREE");
    expect(s.next?.id).toBe("a");
  });

  it("ignora reservas liberadas, completadas y canceladas", () => {
    const s = computeTableLiveState({
      blocked: false,
      reservations: [res("a", "RELEASED", "20:30"), res("b", "CANCELLED", "21:00")],
      now,
      bufferMinutes: 15,
    });
    expect(s.state).toBe("FREE");
  });

  it("bloqueada salvo que haya clientes sentados", () => {
    expect(
      computeTableLiveState({ blocked: true, reservations: [], now, bufferMinutes: 15 }).state,
    ).toBe("BLOCKED");
    expect(
      computeTableLiveState({
        blocked: true,
        reservations: [res("a", "SEATED", "20:30")],
        now,
        bufferMinutes: 15,
      }).state,
    ).toBe("OCCUPIED");
  });

  it("los que han llegado (ARRIVED) son la reserva actual", () => {
    const s = computeTableLiveState({
      blocked: false,
      reservations: [res("a", "ARRIVED", "21:30")],
      now,
      bufferMinutes: 15,
    });
    expect(s.state).toBe("RESERVED");
    expect(s.current?.displayStatus).toBe("ARRIVED");
    expect(s.next).toBeUndefined();
  });
});

describe("formatDuration", () => {
  it("formatea minutos y horas", () => {
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(60)).toBe("1 h");
    expect(formatDuration(80)).toBe("1 h 20 min");
  });
});
