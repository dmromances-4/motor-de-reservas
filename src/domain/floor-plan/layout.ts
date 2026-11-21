/**
 * Modelo del plano de sala (editor): tipos, presets de formas y elementos,
 * geometría (rejilla, giro, redimensionado, zoom), nombres de mesa y
 * validación. Todo puro: se usa en cliente (editor) y servidor (guardado).
 */
import { z } from "zod";

export const TABLE_SHAPES = ["square", "round", "rect", "bar"] as const;
export type TableShape = (typeof TABLE_SHAPES)[number];

export const ELEMENT_KINDS = [
  "WALL",
  "BAR",
  "DOOR",
  "COLUMN",
  "PLANT",
  "LABEL",
] as const;
export type ElementKind = (typeof ELEMENT_KINDS)[number];

export const SHAPE_PRESETS: Record<
  TableShape,
  {
    label: string;
    width: number;
    height: number;
    minCapacity: number;
    maxCapacity: number;
  }
> = {
  square: { label: "Cuadrada", width: 70, height: 70, minCapacity: 2, maxCapacity: 4 },
  round: { label: "Redonda", width: 80, height: 80, minCapacity: 2, maxCapacity: 4 },
  rect: { label: "Rectangular", width: 140, height: 70, minCapacity: 4, maxCapacity: 6 },
  bar: { label: "Barra / taburete", width: 36, height: 36, minCapacity: 1, maxCapacity: 1 },
};

export const ELEMENT_PRESETS: Record<
  ElementKind,
  { label: string; width: number; height: number; defaultLabel: string | null }
> = {
  WALL: { label: "Pared", width: 200, height: 12, defaultLabel: null },
  BAR: { label: "Barra", width: 240, height: 50, defaultLabel: "Barra" },
  DOOR: { label: "Puerta", width: 70, height: 14, defaultLabel: "Entrada" },
  COLUMN: { label: "Columna", width: 28, height: 28, defaultLabel: null },
  PLANT: { label: "Planta", width: 36, height: 36, defaultLabel: null },
  LABEL: { label: "Rótulo", width: 120, height: 32, defaultLabel: "Cocina" },
};

/** Formas antiguas guardadas en BD ("booth") se pintan como rectangulares. */
export function normalizeShape(shape: string): TableShape {
  return (TABLE_SHAPES as readonly string[]).includes(shape)
    ? (shape as TableShape)
    : "rect";
}

export type LayoutTable = {
  id: string;
  name: string;
  shape: TableShape;
  minCapacity: number;
  maxCapacity: number;
  posX: number;
  posY: number;
  width: number;
  height: number;
  rotation: number;
  /** false = guardada para walk-in/teléfono (config): no se ofrece online. */
  onlineBookable: boolean;
};

export type LayoutElement = {
  id: string;
  kind: ElementKind;
  label: string | null;
  posX: number;
  posY: number;
  width: number;
  height: number;
  rotation: number;
};

export type LayoutCombination = {
  id: string;
  name: string;
  minCapacity: number;
  maxCapacity: number;
  tableIds: string[];
};

export type LayoutZone = {
  id: string;
  name: string;
  layoutWidth: number;
  layoutHeight: number;
  backgroundUrl: string | null;
  tables: LayoutTable[];
  elements: LayoutElement[];
  combinations: LayoutCombination[];
};

export type FloorLayout = { zones: LayoutZone[] };

export type LayoutItem = LayoutTable | LayoutElement;

export function isTableItem(item: LayoutItem): item is LayoutTable {
  return "maxCapacity" in item;
}

// ── Ids temporales (elementos creados en el editor, aún sin guardar) ────────

const TEMP_PREFIX = "tmp_";
let tempCounter = 0;

export function makeTempId(): string {
  tempCounter += 1;
  return `${TEMP_PREFIX}${Date.now().toString(36)}${tempCounter.toString(36)}`;
}

export function isTempId(id: string): boolean {
  return id.startsWith(TEMP_PREFIX);
}

// ── Geometría ───────────────────────────────────────────────────────────────

export const MIN_ITEM_SIZE = 12;
export const MIN_CANVAS = { width: 320, height: 240 };
export const MAX_CANVAS = { width: 4000, height: 4000 };

export function snap(value: number, grid: number): number {
  if (!grid || grid <= 1) return Math.round(value);
  return Math.round(value / grid) * grid;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Grados en [0, 360). */
export function normalizeRotation(deg: number): number {
  const r = Math.round(deg) % 360;
  return r < 0 ? r + 360 : r;
}

/**
 * Ángulo de giro a partir del puntero respecto al centro del elemento.
 * 0° = asa arriba. `step` redondea (p. ej. 15°); 0 = libre.
 */
export function rotationFromPointer(
  center: { x: number; y: number },
  pointer: { x: number; y: number },
  step = 15,
): number {
  const rad = Math.atan2(pointer.y - center.y, pointer.x - center.x);
  const deg = (rad * 180) / Math.PI + 90;
  const snapped = step > 0 ? Math.round(deg / step) * step : deg;
  return normalizeRotation(snapped);
}

/** Mantiene el elemento dentro del lienzo (por su posición superior izquierda). */
export function clampToCanvas<T extends { posX: number; posY: number; width: number; height: number }>(
  item: T,
  canvas: { layoutWidth: number; layoutHeight: number },
): T {
  return {
    ...item,
    posX: clamp(item.posX, 0, Math.max(0, canvas.layoutWidth - item.width)),
    posY: clamp(item.posY, 0, Math.max(0, canvas.layoutHeight - item.height)),
  };
}

export function moveItem<T extends { posX: number; posY: number; width: number; height: number }>(
  item: T,
  origin: { posX: number; posY: number },
  delta: { dx: number; dy: number },
  canvas: { layoutWidth: number; layoutHeight: number },
  grid: number,
): T {
  return clampToCanvas(
    {
      ...item,
      posX: snap(origin.posX + delta.dx, grid),
      posY: snap(origin.posY + delta.dy, grid),
    },
    canvas,
  );
}

/**
 * Redimensiona desde la esquina inferior derecha. Con `lockAspect` (mesas
 * cuadradas, redondas, taburetes, columnas) ancho y alto van a la par.
 */
export function resizeItem<T extends { width: number; height: number; posX: number; posY: number }>(
  origin: T,
  delta: { dx: number; dy: number },
  options: {
    grid: number;
    lockAspect?: boolean;
    canvas: { layoutWidth: number; layoutHeight: number };
  },
): T {
  const maxW = Math.max(MIN_ITEM_SIZE, options.canvas.layoutWidth - origin.posX);
  const maxH = Math.max(MIN_ITEM_SIZE, options.canvas.layoutHeight - origin.posY);
  let width = clamp(snap(origin.width + delta.dx, options.grid), MIN_ITEM_SIZE, maxW);
  let height = clamp(snap(origin.height + delta.dy, options.grid), MIN_ITEM_SIZE, maxH);
  if (options.lockAspect) {
    const side = clamp(Math.max(width, height), MIN_ITEM_SIZE, Math.min(maxW, maxH));
    width = side;
    height = side;
  }
  return { ...origin, width, height };
}

export function lockAspectFor(item: LayoutItem): boolean {
  if (isTableItem(item)) return item.shape !== "rect";
  return item.kind === "COLUMN" || item.kind === "PLANT";
}

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 2.5;

export function clampZoom(zoom: number): number {
  return clamp(Math.round(zoom * 100) / 100, ZOOM_MIN, ZOOM_MAX);
}

/** Zoom que hace caber el ancho del plano en el contenedor. */
export function fitZoom(containerWidth: number, layoutWidth: number, padding = 0): number {
  if (containerWidth <= 0 || layoutWidth <= 0) return 1;
  return clampZoom((containerWidth - padding) / layoutWidth);
}

/**
 * Posición de las sillas alrededor de la mesa, relativas a su esquina
 * superior izquierda (antes de girar). Las barras/taburetes no llevan sillas.
 */
export function chairPositions(
  shape: TableShape,
  width: number,
  height: number,
  count: number,
): Array<{ x: number; y: number }> {
  const n = Math.min(Math.max(0, Math.floor(count)), 16);
  if (n === 0 || shape === "bar") return [];
  const gap = 9; // distancia del borde de la mesa al centro de la silla
  if (shape === "round") {
    const cx = width / 2;
    const cy = height / 2;
    const rx = width / 2 + gap;
    const ry = height / 2 + gap;
    return Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * i) / n - Math.PI / 2;
      return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
    });
  }

  const horizontal = width >= height;
  let ends: number;
  if (shape === "square") {
    ends = n >= 3 ? Math.min(2, n - 2) : 0;
  } else {
    ends = n >= 6 ? 2 : n % 2;
  }
  const sides = n - ends;
  const sideA = Math.ceil(sides / 2);
  const sideB = sides - sideA;

  const along = (count: number, length: number) =>
    Array.from({ length: count }, (_, i) => ((i + 1) * length) / (count + 1));

  const points: Array<{ x: number; y: number }> = [];
  if (horizontal) {
    for (const x of along(sideA, width)) points.push({ x, y: -gap });
    for (const x of along(sideB, width)) points.push({ x, y: height + gap });
    if (ends >= 1) points.push({ x: -gap, y: height / 2 });
    if (ends >= 2) points.push({ x: width + gap, y: height / 2 });
  } else {
    for (const y of along(sideA, height)) points.push({ x: -gap, y });
    for (const y of along(sideB, height)) points.push({ x: width + gap, y });
    if (ends >= 1) points.push({ x: width / 2, y: -gap });
    if (ends >= 2) points.push({ x: width / 2, y: height + gap });
  }
  return points;
}

// ── Nombres ─────────────────────────────────────────────────────────────────

const NAME_PATTERN = /^(.*?)(\d+)$/;

/**
 * Siguiente nombre de mesa. Usa el prefijo más común de la zona (p. ej. "T"
 * en una terraza con T1, T2…) y el mayor número con ese prefijo en todo el
 * local, para que no se repitan entre zonas.
 */
export function nextTableName(zoneNames: string[], venueNames: string[]): string {
  const prefixCount = new Map<string, number>();
  for (const name of zoneNames) {
    const m = NAME_PATTERN.exec(name.trim());
    if (!m) continue;
    prefixCount.set(m[1], (prefixCount.get(m[1]) ?? 0) + 1);
  }
  let prefix = "";
  let best = 0;
  for (const [p, c] of prefixCount) {
    if (c > best) {
      best = c;
      prefix = p;
    }
  }
  let max = 0;
  const taken = new Set(venueNames.map((n) => n.trim().toLowerCase()));
  for (const name of venueNames) {
    const m = NAME_PATTERN.exec(name.trim());
    if (m && m[1] === prefix) max = Math.max(max, Number(m[2]));
  }
  let next = max + 1;
  while (taken.has(`${prefix}${next}`.toLowerCase())) next += 1;
  return `${prefix}${next}`;
}

/** Capacidad propuesta al unir mesas: se pierde una plaza por cada unión. */
export function suggestCombinationCapacity(
  tables: Array<{ minCapacity: number; maxCapacity: number }>,
): { minCapacity: number; maxCapacity: number } {
  if (tables.length === 0) return { minCapacity: 1, maxCapacity: 1 };
  const sumMax = tables.reduce((s, t) => s + t.maxCapacity, 0);
  const maxCapacity = Math.max(1, sumMax - (tables.length - 1));
  const largest = Math.max(...tables.map((t) => t.maxCapacity));
  const minCapacity = Math.min(maxCapacity, largest + 1);
  return { minCapacity, maxCapacity };
}

// ── Validación ──────────────────────────────────────────────────────────────

// En zod 4, z.number() ya rechaza Infinity y NaN.
const finite = z.number();

export const layoutTableSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Toda mesa necesita nombre").max(20),
  shape: z.enum(TABLE_SHAPES),
  minCapacity: z.number().int().min(1).max(100),
  maxCapacity: z.number().int().min(1).max(100),
  posX: finite.min(0),
  posY: finite.min(0),
  width: finite.min(MIN_ITEM_SIZE).max(MAX_CANVAS.width),
  height: finite.min(MIN_ITEM_SIZE).max(MAX_CANVAS.height),
  rotation: z.number().int().min(0).max(359),
  onlineBookable: z.boolean(),
});

export const layoutElementSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(ELEMENT_KINDS),
  label: z.string().trim().max(40).nullable(),
  posX: finite.min(0),
  posY: finite.min(0),
  width: finite.min(4).max(MAX_CANVAS.width),
  height: finite.min(4).max(MAX_CANVAS.height),
  rotation: z.number().int().min(0).max(359),
});

export const layoutCombinationSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(40),
  minCapacity: z.number().int().min(1).max(200),
  maxCapacity: z.number().int().min(1).max(200),
  tableIds: z.array(z.string().min(1)).min(2),
});

export const layoutZoneSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Toda zona necesita nombre").max(40),
  layoutWidth: z.number().int().min(MIN_CANVAS.width).max(MAX_CANVAS.width),
  layoutHeight: z.number().int().min(MIN_CANVAS.height).max(MAX_CANVAS.height),
  backgroundUrl: z.string().trim().max(2000).nullable(),
  tables: z.array(layoutTableSchema).max(300),
  elements: z.array(layoutElementSchema).max(500),
  combinations: z.array(layoutCombinationSchema).max(200),
});

export const floorLayoutSchema = z.object({
  zones: z.array(layoutZoneSchema).max(30),
});

export type LayoutIssue = { zoneId: string; itemId?: string; message: string };

/** Reglas de negocio que el esquema no cubre. Vacío = se puede guardar. */
export function validateLayout(layout: FloorLayout): LayoutIssue[] {
  const issues: LayoutIssue[] = [];
  const names = new Map<string, string>();
  for (const zone of layout.zones) {
    const tableIds = new Set(zone.tables.map((t) => t.id));
    for (const t of zone.tables) {
      const key = t.name.trim().toLowerCase();
      if (!key) {
        issues.push({ zoneId: zone.id, itemId: t.id, message: "Hay una mesa sin nombre" });
      } else if (names.has(key)) {
        issues.push({
          zoneId: zone.id,
          itemId: t.id,
          message: `El nombre de mesa "${t.name}" está repetido`,
        });
      } else {
        names.set(key, t.id);
      }
      if (t.minCapacity > t.maxCapacity) {
        issues.push({
          zoneId: zone.id,
          itemId: t.id,
          message: `Mesa ${t.name}: la capacidad mínima supera la máxima`,
        });
      }
    }
    for (const c of zone.combinations) {
      const members = c.tableIds.filter((id) => tableIds.has(id));
      if (members.length < 2) {
        issues.push({
          zoneId: zone.id,
          message: `La combinación "${c.name}" necesita al menos dos mesas de la zona`,
        });
      }
      if (c.minCapacity > c.maxCapacity) {
        issues.push({
          zoneId: zone.id,
          message: `Combinación "${c.name}": la capacidad mínima supera la máxima`,
        });
      }
    }
  }
  return issues;
}

/**
 * Quita de las combinaciones las mesas que ya no existen y descarta las que
 * se quedan con menos de dos mesas (p. ej. al borrar una mesa).
 */
export function pruneCombinations(zone: LayoutZone): LayoutCombination[] {
  const ids = new Set(zone.tables.map((t) => t.id));
  return zone.combinations
    .map((c) => ({ ...c, tableIds: c.tableIds.filter((id) => ids.has(id)) }))
    .filter((c) => c.tableIds.length >= 2);
}

/** Resumen de una zona: mesas y plazas. */
export function zoneSummary(zone: Pick<LayoutZone, "tables">) {
  return {
    tables: zone.tables.length,
    seats: zone.tables.reduce((s, t) => s + t.maxCapacity, 0),
  };
}

/**
 * Qué borrar al guardar: zonas y mesas que existían en BD y ya no están en
 * el plano. Lo nuevo (ids temporales) se crea; lo demás se actualiza.
 */
export function planLayoutSave(
  existing: { zoneIds: string[]; tableIds: string[] },
  next: FloorLayout,
) {
  const nextZoneIds = new Set(next.zones.map((z) => z.id));
  const nextTableIds = new Set(next.zones.flatMap((z) => z.tables.map((t) => t.id)));
  const existingZones = new Set(existing.zoneIds);
  const existingTables = new Set(existing.tableIds);
  return {
    zonesToDelete: existing.zoneIds.filter((id) => !nextZoneIds.has(id)),
    tablesToDelete: existing.tableIds.filter((id) => !nextTableIds.has(id)),
    /** Ids no temporales que no existen en BD: el plano está desfasado. */
    unknownZoneIds: next.zones
      .map((z) => z.id)
      .filter((id) => !isTempId(id) && !existingZones.has(id)),
    unknownTableIds: [...nextTableIds].filter(
      (id) => !isTempId(id) && !existingTables.has(id),
    ),
  };
}

/**
 * Primer hueco libre (rejilla de `step`) donde cabe un rectángulo `w×h` sin
 * pisar mesas ni elementos (con `gap` de margen). Si no hay, el centro.
 */
export function findFreeSpot(
  zone: Pick<LayoutZone, "layoutWidth" | "layoutHeight" | "tables" | "elements">,
  size: { width: number; height: number },
  options: { step?: number; gap?: number; start?: { x: number; y: number } } = {},
): { posX: number; posY: number } {
  const step = options.step ?? 20;
  const gap = options.gap ?? 16;
  const items = [...zone.tables, ...zone.elements];
  const fits = (x: number, y: number) =>
    items.every(
      (it) =>
        x + size.width + gap <= it.posX ||
        it.posX + it.width + gap <= x ||
        y + size.height + gap <= it.posY ||
        it.posY + it.height + gap <= y,
    );
  const sx = options.start ? snap(options.start.x, step) : step;
  const sy = options.start ? snap(options.start.y, step) : step;
  const maxX = zone.layoutWidth - size.width;
  const maxY = zone.layoutHeight - size.height;
  for (let y = sy; y <= maxY; y += step) {
    for (let x = y === sy ? sx : step; x <= maxX; x += step) {
      if (fits(x, y)) return { posX: x, posY: y };
    }
  }
  return {
    posX: snap(Math.max(0, maxX / 2), step),
    posY: snap(Math.max(0, maxY / 2), step),
  };
}

/** Copia de mesas/elementos desplazada, con ids temporales y nombres nuevos. */
export function duplicateItems(
  zone: LayoutZone,
  ids: string[],
  venueTableNames: string[],
  offset = 20,
): { zone: LayoutZone; newIds: string[] } {
  const wanted = new Set(ids);
  const names = [...venueTableNames];
  const zoneNames = zone.tables.map((t) => t.name);
  const newIds: string[] = [];
  const move = <T extends { posX: number; posY: number; width: number; height: number }>(item: T): T =>
    clampToCanvas({ ...item, posX: item.posX + offset, posY: item.posY + offset }, zone);
  const tables = zone.tables
    .filter((t) => wanted.has(t.id))
    .map((t) => {
      const name = nextTableName(zoneNames, names);
      names.push(name);
      zoneNames.push(name);
      const id = makeTempId();
      newIds.push(id);
      return move({ ...t, id, name });
    });
  const elements = zone.elements
    .filter((e) => wanted.has(e.id))
    .map((e) => {
      const id = makeTempId();
      newIds.push(id);
      return move({ ...e, id });
    });
  return {
    zone: { ...zone, tables: [...zone.tables, ...tables], elements: [...zone.elements, ...elements] },
    newIds,
  };
}
