"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireVenueAccess } from "@/lib/auth";
import { requireSettingsEditor } from "@/lib/settings-access";
import {
  FloorPlanError,
  saveFloorLayout,
} from "@/domain/floor-plan/floor-plan-service";
import type { FloorLayout } from "@/domain/floor-plan/layout";
import {
  assignReservationTables,
  seatWalkIn,
  updateReservation,
} from "@/domain/reservations/service";
import {
  suggestTablesForParty,
  type TableSuggestion,
} from "@/domain/agent/table-optimizer";
import { isReservationStatus } from "@/domain/reservations/status";
import { resolveDurationMinutes, parseDurationRules } from "@/domain/availability/rules";
import type { ReservationStatus } from "@/generated/prisma/client";

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string };

/** Mensajes para el equipo de sala (sin detalles internos). */
const ERROR_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "Tu sesión ha caducado. Vuelve a iniciar sesión.",
  FORBIDDEN: "No tienes permiso para hacer esto en este local.",
  NOT_FOUND: "La reserva ya no existe.",
  INVALID_STATUS: "Esta reserva ya no está activa.",
  INVALID_TRANSITION: "Ese cambio de estado no está permitido.",
  NO_TABLES: "Elige al menos una mesa.",
  INVALID_TABLES: "Alguna mesa ya no existe. Recarga el plano.",
  TABLE_BLOCKED: "La mesa está bloqueada. Desbloquéala primero.",
  CAPACITY_TOO_LOW: "No caben: elige una mesa más grande o une varias.",
  TABLE_CONFLICT: "La mesa está ocupada o reservada en ese horario.",
  NOT_ENOUGH_TIME: "La mesa tiene otra reserva en menos de 30 minutos.",
  INVALID_PARTY_SIZE: "Indica cuántas personas son.",
  SERVICE_NOT_FOUND: "No hay ningún turno activo en el local.",
  SLOT_UNAVAILABLE: "No hay disponibilidad.",
};

function toError(error: unknown): { ok: false; error: string } {
  if (error instanceof FloorPlanError) return { ok: false, error: error.userMessage };
  const code = error instanceof Error ? error.message : "";
  if (!ERROR_MESSAGES[code]) console.error("[floor-plan]", error);
  return { ok: false, error: ERROR_MESSAGES[code] ?? "No se ha podido completar. Inténtalo de nuevo." };
}

function revalidateFloor() {
  revalidatePath("/dashboard/floor-plan");
  revalidatePath("/dashboard/host");
}

// ── Editor (MANAGER / OWNER) ────────────────────────────────────────────────

export async function saveFloorLayoutAction(
  venueId: string,
  layout: FloorLayout,
): Promise<ActionResult<FloorLayout>> {
  try {
    await requireSettingsEditor(venueId);
    const saved = await saveFloorLayout(venueId, layout);
    revalidateFloor();
    return { ok: true, data: saved };
  } catch (error) {
    return toError(error);
  }
}

// ── En vivo (todo el equipo, HOST incluido) ─────────────────────────────────

async function assertTablesInVenue(venueId: string, tableIds: string[]) {
  const count = await prisma.table.count({ where: { id: { in: tableIds }, zone: { venueId } } });
  if (count !== new Set(tableIds).size) throw new Error("INVALID_TABLES");
}

/** Asigna o cambia de mesa una reserva (también si ya está sentada). */
export async function assignTablesAction(
  venueId: string,
  reservationId: string,
  tableIds: string[],
): Promise<ActionResult> {
  try {
    await requireVenueAccess(venueId);
    await assignReservationTables(reservationId, venueId, tableIds);
    revalidateFloor();
    return { ok: true };
  } catch (error) {
    return toError(error);
  }
}

export async function seatWalkInAction(
  venueId: string,
  input: {
    tableIds: string[];
    partySize: number;
    firstName?: string;
    phone?: string;
    notes?: string;
    serviceId?: string;
  },
): Promise<ActionResult<{ shortened: boolean; durationMinutes: number }>> {
  try {
    await requireVenueAccess(venueId);
    const result = await seatWalkIn({
      venueId,
      tableIds: input.tableIds,
      partySize: Number(input.partySize),
      firstName: input.firstName?.slice(0, 60),
      phone: input.phone?.slice(0, 30),
      notes: input.notes?.slice(0, 500),
      serviceId: input.serviceId,
    });
    revalidateFloor();
    return {
      ok: true,
      data: { shortened: result.shortened, durationMinutes: result.durationMinutes },
    };
  } catch (error) {
    return toError(error);
  }
}

/** Cambia el estado de una reserva desde el mapa (sentar, liberar, no-show…). */
export async function changeReservationStatusAction(
  venueId: string,
  reservationId: string,
  status: string,
): Promise<ActionResult> {
  try {
    const { session } = await requireVenueAccess(venueId);
    if (!isReservationStatus(status)) throw new Error("INVALID_TRANSITION");
    await updateReservation(
      reservationId,
      venueId,
      { status: status as ReservationStatus },
      session.user.email ?? session.user.id,
    );
    revalidateFloor();
    return { ok: true };
  } catch (error) {
    return toError(error);
  }
}

/** Bloquea (no se ofrece ni se asigna) o desbloquea una mesa. */
export async function setTableBlockedAction(
  venueId: string,
  tableId: string,
  blocked: boolean,
): Promise<ActionResult> {
  try {
    await requireVenueAccess(venueId);
    await assertTablesInVenue(venueId, [tableId]);
    let status: "BLOCKED" | "FREE" | "OCCUPIED" = "BLOCKED";
    if (!blocked) {
      const seated = await prisma.reservationTable.count({
        where: { tableId, reservation: { status: "SEATED" } },
      });
      status = seated > 0 ? "OCCUPIED" : "FREE";
    }
    await prisma.table.update({ where: { id: tableId }, data: { status } });
    revalidateFloor();
    return { ok: true };
  } catch (error) {
    return toError(error);
  }
}

/** Sugerencias de mesa para una reserva existente o para un walk-in ahora. */
export async function suggestTablesAction(
  venueId: string,
  input: { reservationId: string } | { partySize: number; serviceId?: string },
): Promise<ActionResult<TableSuggestion[]>> {
  try {
    await requireVenueAccess(venueId);
    if ("reservationId" in input) {
      const r = await prisma.reservation.findFirst({
        where: { id: input.reservationId, venueId },
        select: { partySize: true, dateTime: true, durationMinutes: true, status: true },
      });
      if (!r) throw new Error("NOT_FOUND");
      // Si ya han llegado o están sentados, la mesa hace falta desde ahora.
      const start =
        r.status === "SEATED" || r.status === "ARRIVED" || r.dateTime < new Date()
          ? new Date(Math.max(Date.now(), r.dateTime.getTime()))
          : r.dateTime;
      const data = await suggestTablesForParty({
        venueId,
        partySize: r.partySize,
        start,
        durationMinutes: Math.max(
          30,
          r.durationMinutes - Math.floor((start.getTime() - r.dateTime.getTime()) / 60_000),
        ),
        excludeReservationId: input.reservationId,
      });
      return { ok: true, data };
    }
    const partySize = Number(input.partySize);
    if (!Number.isInteger(partySize) || partySize < 1) throw new Error("INVALID_PARTY_SIZE");
    const venue = await prisma.venue.findUnique({
      where: { id: venueId },
      select: {
        durationRules: true,
        services: { where: { isActive: true }, select: { id: true, durationMinutes: true } },
      },
    });
    const service =
      venue?.services.find((s) => s.id === input.serviceId) ?? venue?.services[0];
    const durationMinutes = resolveDurationMinutes(
      parseDurationRules(venue?.durationRules),
      partySize,
      service?.durationMinutes ?? 90,
    );
    const data = await suggestTablesForParty({
      venueId,
      partySize,
      start: new Date(),
      durationMinutes,
      forWalkIn: true,
    });
    return { ok: true, data };
  } catch (error) {
    return toError(error);
  }
}
