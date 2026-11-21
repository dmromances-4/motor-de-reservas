import { describe, expect, it } from "vitest";
import { validateLayout } from "@/domain/floor-plan/layout";
import {
  FLOOR_TEMPLATES,
  buildQuickFloorLayout,
  groupsFromTables,
  minCapacityFor,
  normalizeGroups,
  quickFloorSchema,
  summarizeGroups,
} from "./quick-floor";

let n = 0;
const ids = () => `tmp_t${++n}`;

describe("sala rápida", () => {
  it("6×2, 8×4 y 2×6 generan 16 mesas y 56 plazas numeradas", () => {
    const layout = buildQuickFloorLayout(
      { zoneName: "Sala", groups: [{ count: 6, seats: 2 }, { count: 8, seats: 4 }, { count: 2, seats: 6 }] },
      ids,
    );
    expect(layout.zones).toHaveLength(1);
    const tables = layout.zones[0].tables;
    expect(tables).toHaveLength(16);
    expect(tables.map((t) => t.name)).toEqual(Array.from({ length: 16 }, (_, i) => String(i + 1)));
    expect(tables.reduce((a, t) => a + t.maxCapacity, 0)).toBe(56);
    expect(validateLayout(layout)).toEqual([]);
  });

  it("las mesas no se salen del lienzo ni se solapan", () => {
    const layout = buildQuickFloorLayout(
      { zoneName: "Sala", groups: [{ count: 30, seats: 4 }, { count: 5, seats: 10 }] },
      ids,
    );
    const zone = layout.zones[0];
    for (const t of zone.tables) {
      expect(t.posX + t.width).toBeLessThanOrEqual(zone.layoutWidth);
      expect(t.posY + t.height).toBeLessThanOrEqual(zone.layoutHeight);
    }
    type T = (typeof zone.tables)[number];
    const overlap = (a: T, b: T) =>
      a.posX < b.posX + b.width && b.posX < a.posX + a.width && a.posY < b.posY + b.height && b.posY < a.posY + a.height;
    for (let i = 0; i < zone.tables.length; i += 1) {
      for (let j = i + 1; j < zone.tables.length; j += 1) {
        expect(overlap(zone.tables[i], zone.tables[j])).toBe(false);
      }
    }
  });

  it("agrupa por plazas y quita grupos vacíos", () => {
    expect(normalizeGroups([{ count: 2, seats: 4 }, { count: 0, seats: 2 }, { count: 3, seats: 4 }])).toEqual([
      { count: 5, seats: 4 },
    ]);
    expect(summarizeGroups([{ count: 2, seats: 2 }, { count: 1, seats: 6 }])).toEqual({ tables: 3, seats: 10 });
    expect(groupsFromTables([{ maxCapacity: 2 }, { maxCapacity: 4 }, { maxCapacity: 2 }])).toEqual([
      { count: 2, seats: 2 },
      { count: 1, seats: 4 },
    ]);
  });

  it("capacidad mínima razonable", () => {
    expect(minCapacityFor(2)).toBe(1);
    expect(minCapacityFor(4)).toBe(2);
    expect(minCapacityFor(8)).toBe(6);
  });

  it("valida que haya mesas y no demasiadas", () => {
    expect(quickFloorSchema.safeParse({ zoneName: "Sala", groups: [] }).success).toBe(false);
    expect(quickFloorSchema.safeParse({ zoneName: "Sala", groups: [{ count: 120, seats: 2 }, { count: 1, seats: 2 }] }).success).toBe(false);
    expect(quickFloorSchema.safeParse({ zoneName: "Sala", groups: [{ count: 4, seats: 2 }] }).success).toBe(true);
  });

  it("todas las plantillas son válidas", () => {
    for (const t of FLOOR_TEMPLATES) {
      expect(quickFloorSchema.safeParse({ zoneName: "Sala", groups: t.groups }).success).toBe(true);
      expect(validateLayout(buildQuickFloorLayout({ zoneName: "Sala", groups: t.groups }, ids))).toEqual([]);
    }
  });
});
