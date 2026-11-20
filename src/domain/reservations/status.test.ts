import { describe, expect, it } from "vitest";
import {
  ACTIVE_RESERVATION_STATUSES,
  LEGEND_STATUSES,
  RESERVATION_STATUSES,
  STATUS_COLORS,
  STATUS_LABELS,
  allowedTransitions,
  canTransition,
  effectiveStatus,
  initialReservationStatus,
  isActiveStatus,
  isTerminalStatus,
  isVisitFinished,
} from "./status";

describe("canTransition", () => {
  it("permite el ciclo completo de sala", () => {
    const path = ["CONFIRMED", "ARRIVED", "SEATED", "RELEASED"];
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransition(path[i], path[i + 1])).toBe(true);
    }
  });

  it("permite aprobar o rechazar un grupo solicitado", () => {
    expect(canTransition("GROUP_REQUESTED", "CONFIRMED")).toBe(true);
    expect(canTransition("GROUP_REQUESTED", "PENDING")).toBe(true);
    expect(canTransition("GROUP_REQUESTED", "CANCELLED")).toBe(true);
    expect(canTransition("GROUP_REQUESTED", "SEATED")).toBe(false);
  });

  it("una reserva tarde puede llegar, sentarse o acabar en no-show", () => {
    expect(canTransition("CONFIRMED", "LATE")).toBe(true);
    expect(canTransition("LATE", "ARRIVED")).toBe(true);
    expect(canTransition("LATE", "SEATED")).toBe(true);
    expect(canTransition("LATE", "NO_SHOW")).toBe(true);
  });

  it("no permite liberar una mesa que no estaba sentada", () => {
    expect(canTransition("CONFIRMED", "RELEASED")).toBe(false);
    expect(canTransition("ARRIVED", "RELEASED")).toBe(false);
  });

  it("no permite volver atrás desde sentados", () => {
    expect(canTransition("SEATED", "CONFIRMED")).toBe(false);
    expect(canTransition("SEATED", "CANCELLED")).toBe(false);
  });

  it("permite corregir un no-show si el cliente aparece", () => {
    expect(canTransition("NO_SHOW", "ARRIVED")).toBe(true);
    expect(canTransition("NO_SHOW", "SEATED")).toBe(true);
    expect(canTransition("NO_SHOW", "CONFIRMED")).toBe(false);
  });

  it("rechaza estados desconocidos y transiciones a sí mismo", () => {
    expect(canTransition("FOO", "CONFIRMED")).toBe(false);
    expect(canTransition("CONFIRMED", "FOO")).toBe(false);
    for (const s of RESERVATION_STATUSES) {
      expect(canTransition(s, s)).toBe(false);
    }
  });

  it("los estados terminales no tienen salida", () => {
    for (const s of ["RELEASED", "COMPLETED", "CANCELLED"]) {
      expect(isTerminalStatus(s)).toBe(true);
      expect(allowedTransitions(s)).toHaveLength(0);
    }
    expect(isTerminalStatus("CONFIRMED")).toBe(false);
  });
});

describe("estados activos", () => {
  it("una mesa liberada deja de ocupar capacidad", () => {
    expect(isActiveStatus("SEATED")).toBe(true);
    expect(isActiveStatus("RELEASED")).toBe(false);
    expect(isActiveStatus("COMPLETED")).toBe(false);
  });

  it("los grupos solicitados, llegadas y tardes ocupan capacidad", () => {
    for (const s of ["GROUP_REQUESTED", "LATE", "ARRIVED"]) {
      expect(isActiveStatus(s)).toBe(true);
    }
  });

  it("cancelados y no-show no ocupan", () => {
    expect(isActiveStatus("CANCELLED")).toBe(false);
    expect(isActiveStatus("NO_SHOW")).toBe(false);
  });

  it("RELEASED y COMPLETED cuentan como visita finalizada", () => {
    expect(isVisitFinished("RELEASED")).toBe(true);
    expect(isVisitFinished("COMPLETED")).toBe(true);
    expect(isVisitFinished("SEATED")).toBe(false);
  });

  it("todo estado activo tiene alguna salida", () => {
    for (const s of ACTIVE_RESERVATION_STATUSES) {
      expect(allowedTransitions(s).length).toBeGreaterThan(0);
    }
  });
});

describe("effectiveStatus", () => {
  const dateTime = new Date("2026-11-20T21:00:00Z");

  it("marca como tarde una confirmada pasada la cortesía", () => {
    const now = new Date("2026-11-20T21:16:00Z");
    expect(effectiveStatus({ status: "CONFIRMED", dateTime }, now)).toBe("LATE");
    expect(effectiveStatus({ status: "PENDING", dateTime }, now)).toBe("LATE");
  });

  it("respeta la cortesía", () => {
    const now = new Date("2026-11-20T21:10:00Z");
    expect(effectiveStatus({ status: "CONFIRMED", dateTime }, now)).toBe(
      "CONFIRMED",
    );
    expect(effectiveStatus({ status: "CONFIRMED", dateTime }, now, 5)).toBe(
      "LATE",
    );
  });

  it("no toca estados con el cliente ya en el local o terminales", () => {
    const now = new Date("2026-11-20T23:00:00Z");
    for (const status of ["ARRIVED", "SEATED", "RELEASED", "CANCELLED"]) {
      expect(effectiveStatus({ status, dateTime }, now)).toBe(status);
    }
  });
});

describe("leyenda", () => {
  it("todos los estados tienen etiqueta y color", () => {
    for (const s of RESERVATION_STATUSES) {
      expect(STATUS_LABELS[s]).toBeTruthy();
      expect(STATUS_COLORS[s].dot).toMatch(/^bg-/);
    }
    expect(LEGEND_STATUSES.length).toBeGreaterThan(5);
  });
});

describe("initialReservationStatus", () => {
  it("confirma directamente si no hay umbral de grupo", () => {
    expect(initialReservationStatus({ partySize: 20 })).toBe("CONFIRMED");
    expect(
      initialReservationStatus({ partySize: 20, groupRequestMinPartySize: null }),
    ).toBe("CONFIRMED");
  });

  it("deja como grupo solicitado a partir del umbral", () => {
    expect(
      initialReservationStatus({ partySize: 7, groupRequestMinPartySize: 8 }),
    ).toBe("CONFIRMED");
    expect(
      initialReservationStatus({ partySize: 8, groupRequestMinPartySize: 8 }),
    ).toBe("GROUP_REQUESTED");
  });
});
