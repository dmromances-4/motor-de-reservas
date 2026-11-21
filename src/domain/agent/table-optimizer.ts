import { addMinutes } from "date-fns";
import { prisma } from "@/lib/prisma";
import { buildAvailabilityInput } from "@/domain/availability/fetch-context";
import {
  extendSeatedOvertime,
  listAvailableCombinationsForSlot,
  listAvailableTablesForSlot,
  validateSlotAvailable,
} from "@/domain/availability/engine";
import { ACTIVE_RESERVATION_STATUSES } from "@/domain/reservations/status";

const WALK_IN_LOOKBACK_WEEKS = 8;
const WALK_IN_THRESHOLD = 5;
const WALK_IN_OVERSIZE_PENALTY = 25;

export type TableCandidate = {
  id: string;
  minCapacity: number;
  maxCapacity: number;
};

export type OptimizeTableInput = {
  venueId: string;
  dateTime: string;
  partySize: number;
  serviceId?: string;
};

export type OptimizeTableOutput = {
  tableIds: string[];
  score: number;
  rationale: string;
};

/** Pure scoring for unit tests — higher is better. */
export function scoreTableCandidate(
  partySize: number,
  maxCapacity: number,
  walkInHeavy: boolean,
): number {
  let score = 0;

  if (maxCapacity === partySize) {
    score += 100;
  } else if (maxCapacity > partySize) {
    const excess = maxCapacity - partySize;
    score += Math.max(0, 80 - excess * 20);
  }

  if (walkInHeavy && maxCapacity > partySize) {
    score -= WALK_IN_OVERSIZE_PENALTY;
  }

  return score;
}

export function pickBestTable(
  candidates: TableCandidate[],
  partySize: number,
  walkInHeavy: boolean,
): OptimizeTableOutput | null {
  if (candidates.length === 0) return null;

  let best: { table: TableCandidate; score: number } | null = null;

  for (const table of candidates) {
    const score = scoreTableCandidate(partySize, table.maxCapacity, walkInHeavy);
    if (!best || score > best.score) {
      best = { table, score };
    }
  }

  if (!best) return null;

  const fitted = best.table.maxCapacity === partySize;
  const rationale = fitted
    ? `Mesa ${best.table.maxCapacity} plazas ajustada al grupo de ${partySize} (score ${best.score}).`
    : walkInHeavy
      ? `Mesa de ${best.table.maxCapacity} plazas; turno con histórico alto de walk-ins — se evita mesa mayor si hay alternativa (score ${best.score}).`
      : `Mesa de ${best.table.maxCapacity} plazas para ${partySize} comensales (score ${best.score}).`;

  return {
    tableIds: [best.table.id],
    score: best.score,
    rationale,
  };
}

async function countWalkInsForSlot(
  venueId: string,
  dateTime: Date,
): Promise<number> {
  const slotLocal = new Date(dateTime);
  const dayOfWeek = slotLocal.getDay();
  const hour = slotLocal.getHours();
  const since = addMinutes(new Date(), -WALK_IN_LOOKBACK_WEEKS * 7 * 24 * 60);

  const walkIns = await prisma.reservation.findMany({
    where: {
      venueId,
      source: "WALK_IN",
      status: { notIn: ["CANCELLED"] },
      dateTime: { gte: since },
    },
    select: { dateTime: true },
  });

  return walkIns.filter((r) => {
    const d = new Date(r.dateTime);
    if (d.getDay() !== dayOfWeek) return false;
    const diffHours = Math.abs(d.getHours() - hour);
    return diffHours <= 1;
  }).length;
}

export async function optimizeTableAssignment(
  input: OptimizeTableInput,
): Promise<OptimizeTableOutput | null> {
  const date = input.dateTime.slice(0, 10);
  const availability = await buildAvailabilityInput({
    venueId: input.venueId,
    date,
    partySize: input.partySize,
    serviceId: input.serviceId,
  });

  if (!availability || availability.venue.capacityMode !== "tables") {
    return null;
  }

  if (!validateSlotAvailable(availability, input.dateTime)) {
    return null;
  }

  const slotStart = new Date(input.dateTime);
  const slotEnd = addMinutes(
    slotStart,
    availability.service.durationMinutes + availability.venue.bufferMinutes,
  );

  const tables = availability.tables ?? [];
  const candidates = listAvailableTablesForSlot(
    slotStart,
    slotEnd,
    input.partySize,
    availability.existingReservations,
    tables,
    availability.venue.bufferMinutes,
  );

  const walkInCount = await countWalkInsForSlot(input.venueId, slotStart);
  const walkInHeavy = walkInCount >= WALK_IN_THRESHOLD;

  return pickBestTable(candidates, input.partySize, walkInHeavy);
}

// ── Sugerencias para el mapa en vivo (asignar / sentar walk-in) ─────────────

export type SuggestionTable = TableCandidate & {
  name?: string;
  /** false = mesa guardada para walk-in/teléfono. */
  onlineBookable?: boolean;
};

export type SuggestionCombination = {
  id: string;
  name?: string;
  tableIds: string[];
  maxCapacity: number;
};

export type TableSuggestion = {
  kind: "table" | "combination";
  tableIds: string[];
  combinationId?: string;
  label: string;
  capacity: number;
  score: number;
  rationale: string;
};

/** Penalización de unir mesas frente a una mesa sola equivalente. */
const COMBINATION_PENALTY = 15;
/** Las mesas guardadas para walk-in se reservan para quien llega sin reserva. */
const WALK_IN_TABLE_BONUS = 10;

/**
 * Ordena mesas y combinaciones libres para un grupo (mayor puntuación
 * primero). Reutiliza `scoreTableCandidate`: premia el ajuste de plazas,
 * penaliza unir mesas y, para walk-ins, prefiere las mesas que config guarda
 * para walk-in/teléfono (y al revés para reservas).
 */
export function rankTableSuggestions(params: {
  partySize: number;
  tables: SuggestionTable[];
  combinations?: SuggestionCombination[];
  walkInHeavy?: boolean;
  forWalkIn?: boolean;
  limit?: number;
}): TableSuggestion[] {
  const { partySize, walkInHeavy = false, forWalkIn = false } = params;
  const names = new Map(params.tables.map((t) => [t.id, t.name ?? t.id]));
  const out: TableSuggestion[] = [];

  for (const t of params.tables) {
    let score = scoreTableCandidate(partySize, t.maxCapacity, walkInHeavy);
    const heldBack = t.onlineBookable === false;
    if (heldBack) score += forWalkIn ? WALK_IN_TABLE_BONUS : -WALK_IN_TABLE_BONUS / 2;
    const name = t.name ?? t.id;
    out.push({
      kind: "table",
      tableIds: [t.id],
      label: name,
      capacity: t.maxCapacity,
      score,
      rationale:
        (t.maxCapacity === partySize
          ? `Ajustada: ${t.maxCapacity} plazas para ${partySize}`
          : `${t.maxCapacity} plazas para ${partySize}`) +
        (heldBack && forWalkIn ? " · mesa guardada para walk-in" : ""),
    });
  }

  for (const c of params.combinations ?? []) {
    const label = c.name || c.tableIds.map((id) => names.get(id) ?? id).join(" + ");
    out.push({
      kind: "combination",
      tableIds: [...c.tableIds],
      combinationId: c.id,
      label,
      capacity: c.maxCapacity,
      score: scoreTableCandidate(partySize, c.maxCapacity, walkInHeavy) - COMBINATION_PENALTY,
      rationale: `Unir ${c.tableIds.length} mesas: ${c.maxCapacity} plazas para ${partySize}`,
    });
  }

  return out
    .sort((a, b) => b.score - a.score || a.capacity - b.capacity || a.label.localeCompare(b.label, "es"))
    .slice(0, params.limit ?? 3);
}

/**
 * Sugerencias de mesa para un grupo en un rango (reserva existente o walk-in
 * ahora). Solo mesas/combinaciones libres según el motor de disponibilidad.
 */
export async function suggestTablesForParty(input: {
  venueId: string;
  partySize: number;
  start: Date;
  durationMinutes: number;
  excludeReservationId?: string;
  forWalkIn?: boolean;
  limit?: number;
}): Promise<TableSuggestion[]> {
  const venue = await prisma.venue.findUnique({
    where: { id: input.venueId },
    select: {
      bufferMinutes: true,
      zones: {
        select: {
          tables: {
            select: {
              id: true,
              name: true,
              minCapacity: true,
              maxCapacity: true,
              status: true,
              onlineBookable: true,
            },
          },
          combinations: {
            select: { id: true, name: true, tableIds: true, minCapacity: true, maxCapacity: true },
          },
        },
      },
    },
  });
  if (!venue) return [];
  const buffer = venue.bufferMinutes;
  const end = addMinutes(input.start, input.durationMinutes + buffer);

  const rows = await prisma.reservation.findMany({
    where: {
      venueId: input.venueId,
      status: { in: [...ACTIVE_RESERVATION_STATUSES] },
      dateTime: { lt: end, gt: addMinutes(input.start, -24 * 60) },
      ...(input.excludeReservationId ? { id: { not: input.excludeReservationId } } : {}),
    },
    select: {
      dateTime: true,
      partySize: true,
      durationMinutes: true,
      status: true,
      tables: { select: { tableId: true } },
    },
  });
  const reservations = extendSeatedOvertime(
    rows.map((r) => ({
      dateTime: r.dateTime,
      partySize: r.partySize,
      durationMinutes: r.durationMinutes,
      status: r.status as string,
      tableIds: r.tables.map((t) => t.tableId),
    })),
    new Date(),
  );

  const tables = venue.zones.flatMap((z) => z.tables);
  const singles = listAvailableTablesForSlot(
    input.start,
    end,
    input.partySize,
    reservations,
    tables,
    buffer,
  );
  const combos = listAvailableCombinationsForSlot(
    input.start,
    end,
    input.partySize,
    reservations,
    tables,
    venue.zones.flatMap((z) => z.combinations),
    buffer,
  );
  const byId = new Map(tables.map((t) => [t.id, t]));
  const walkInHeavy =
    (await countWalkInsForSlot(input.venueId, input.start)) >= WALK_IN_THRESHOLD;

  return rankTableSuggestions({
    partySize: input.partySize,
    tables: singles.map((t) => ({ ...t, name: byId.get(t.id)?.name })),
    combinations: combos.map((c) => ({
      id: c.id,
      name: venue.zones.flatMap((z) => z.combinations).find((x) => x.id === c.id)?.name,
      tableIds: c.tableIds,
      maxCapacity: c.maxCapacity,
    })),
    walkInHeavy,
    forWalkIn: input.forWalkIn,
    limit: input.limit,
  });
}
