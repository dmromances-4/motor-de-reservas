/**
 * "Sala rápida" del asistente: a partir de grupos de mesas (6×2, 8×4, 2×6) o
 * de una plantilla genera una zona con las mesas colocadas en rejilla, lista
 * para `saveFloorLayout`. Puro y determinista.
 */
import { z } from "zod";
import { makeTempId, type FloorLayout, type LayoutTable, type TableShape } from "@/domain/floor-plan/layout";

export const MAX_QUICK_TABLES = 120;
export const MAX_TABLE_SEATS = 20;

export const tableGroupSchema = z.object({
  count: z.coerce.number().int().min(0, "Número de mesas no válido").max(MAX_QUICK_TABLES),
  seats: z.coerce.number().int().min(1, "Mínimo 1 plaza").max(MAX_TABLE_SEATS, `Máximo ${MAX_TABLE_SEATS} plazas`),
});
export type TableGroup = z.infer<typeof tableGroupSchema>;

export const quickFloorShape = {
  zoneName: z.string().trim().min(1, "La zona necesita un nombre").max(40),
  groups: z.array(tableGroupSchema).max(10),
};

/** Problema del total de mesas (null = correcto). */
export function quickFloorProblem(groups: TableGroup[]): string | null {
  const total = groups.reduce((acc, g) => acc + g.count, 0);
  if (total === 0) return "Añade al menos una mesa.";
  if (total > MAX_QUICK_TABLES) return `Como máximo ${MAX_QUICK_TABLES} mesas en la sala rápida.`;
  return null;
}

export const quickFloorSchema = z.object(quickFloorShape).superRefine((v, ctx) => {
  const problem = quickFloorProblem(v.groups);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});
export type QuickFloorInput = z.input<typeof quickFloorSchema>;

export type FloorTemplate = {
  key: string;
  label: string;
  description: string;
  groups: TableGroup[];
};

export const FLOOR_TEMPLATES: FloorTemplate[] = [
  {
    key: "small",
    label: "Bistró pequeño",
    description: "Unas 30 plazas",
    groups: [
      { count: 5, seats: 2 },
      { count: 5, seats: 4 },
    ],
  },
  {
    key: "medium",
    label: "Restaurante mediano",
    description: "Unas 60 plazas",
    groups: [
      { count: 6, seats: 2 },
      { count: 8, seats: 4 },
      { count: 2, seats: 6 },
    ],
  },
  {
    key: "large",
    label: "Restaurante grande",
    description: "Más de 100 plazas",
    groups: [
      { count: 10, seats: 2 },
      { count: 14, seats: 4 },
      { count: 4, seats: 6 },
      { count: 2, seats: 8 },
    ],
  },
  {
    key: "tapas",
    label: "Bar de tapas",
    description: "Barra y mesas altas",
    groups: [
      { count: 8, seats: 2 },
      { count: 4, seats: 4 },
    ],
  },
];

/** Agrupa por plazas y quita grupos vacíos (8×4 + 2×4 = 10×4). */
export function normalizeGroups(groups: TableGroup[]): TableGroup[] {
  const bySeats = new Map<number, number>();
  for (const g of groups) {
    if (g.count <= 0) continue;
    bySeats.set(g.seats, (bySeats.get(g.seats) ?? 0) + g.count);
  }
  return [...bySeats.entries()]
    .sort(([a], [b]) => a - b)
    .map(([seats, count]) => ({ count, seats }));
}

export function summarizeGroups(groups: TableGroup[]): { tables: number; seats: number } {
  const normalized = normalizeGroups(groups);
  return {
    tables: normalized.reduce((acc, g) => acc + g.count, 0),
    seats: normalized.reduce((acc, g) => acc + g.count * g.seats, 0),
  };
}

/** Forma y tamaño según plazas: 2 → cuadrada pequeña, 3–4 → cuadrada, 5+ → rectangular. */
export function shapeForSeats(seats: number): { shape: TableShape; width: number; height: number } {
  if (seats <= 2) return { shape: "square", width: 60, height: 60 };
  if (seats <= 4) return { shape: "square", width: 76, height: 76 };
  if (seats <= 6) return { shape: "rect", width: 130, height: 72 };
  return { shape: "rect", width: Math.min(260, 130 + (seats - 6) * 20), height: 80 };
}

/** Mínimo de comensales que se sientan en una mesa (evita dar una de 6 a 2). */
export function minCapacityFor(seats: number): number {
  if (seats <= 2) return 1;
  if (seats <= 4) return 2;
  return Math.max(2, seats - 2);
}

const GAP = 40;
const MARGIN = 40;
const ROW_WIDTH = 900;

/**
 * Genera el plano: una zona con las mesas numeradas 1…N (de menos a más
 * plazas) colocadas por filas. `idFactory` permite tests deterministas.
 */
export function buildQuickFloorLayout(
  input: { zoneName: string; groups: TableGroup[] },
  idFactory: () => string = makeTempId,
): FloorLayout {
  const groups = normalizeGroups(input.groups);
  const tables: LayoutTable[] = [];
  let x = MARGIN;
  let y = MARGIN;
  let rowHeight = 0;
  let n = 1;
  for (const group of groups) {
    const size = shapeForSeats(group.seats);
    for (let i = 0; i < group.count; i += 1) {
      if (x + size.width > ROW_WIDTH - MARGIN && x > MARGIN) {
        x = MARGIN;
        y += rowHeight + GAP;
        rowHeight = 0;
      }
      tables.push({
        id: idFactory(),
        name: String(n),
        shape: size.shape,
        minCapacity: minCapacityFor(group.seats),
        maxCapacity: group.seats,
        posX: x,
        posY: y,
        width: size.width,
        height: size.height,
        rotation: 0,
        onlineBookable: true,
      });
      n += 1;
      x += size.width + GAP;
      rowHeight = Math.max(rowHeight, size.height);
    }
    // Cada tamaño de mesa empieza fila nueva: la sala queda ordenada.
    if (x > MARGIN) {
      x = MARGIN;
      y += rowHeight + GAP;
      rowHeight = 0;
    }
  }
  const height = Math.max(400, y + MARGIN);
  return {
    zones: [
      {
        id: idFactory(),
        name: input.zoneName.trim() || "Sala",
        layoutWidth: ROW_WIDTH,
        layoutHeight: Math.min(4000, height),
        backgroundUrl: null,
        tables,
        elements: [],
        combinations: [],
      },
    ],
  };
}

/** Grupos a partir de un plano existente (para retomar el paso). */
export function groupsFromTables(tables: Array<{ maxCapacity: number }>): TableGroup[] {
  return normalizeGroups(tables.map((t) => ({ count: 1, seats: t.maxCapacity })));
}
