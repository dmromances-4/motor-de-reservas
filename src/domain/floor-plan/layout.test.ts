import { describe, expect, it } from "vitest";
import {
  chairPositions,
  clampToCanvas,
  duplicateItems,
  findFreeSpot,
  fitZoom,
  floorLayoutSchema,
  isTempId,
  makeTempId,
  moveItem,
  nextTableName,
  normalizeRotation,
  normalizeShape,
  planLayoutSave,
  pruneCombinations,
  resizeItem,
  rotationFromPointer,
  snap,
  suggestCombinationCapacity,
  validateLayout,
  type FloorLayout,
  type LayoutTable,
  type LayoutZone,
} from "./layout";

const canvas = { layoutWidth: 800, layoutHeight: 600 };

function table(partial: Partial<LayoutTable> = {}): LayoutTable {
  return {
    id: "t1",
    name: "1",
    shape: "square",
    minCapacity: 2,
    maxCapacity: 4,
    onlineBookable: true,
    posX: 100,
    posY: 100,
    width: 70,
    height: 70,
    rotation: 0,
    ...partial,
  };
}

function zone(partial: Partial<LayoutZone> = {}): LayoutZone {
  return {
    id: "z1",
    name: "Salón",
    layoutWidth: 800,
    layoutHeight: 600,
    backgroundUrl: null,
    tables: [],
    elements: [],
    combinations: [],
    ...partial,
  };
}

describe("geometría", () => {
  it("ajusta a la rejilla", () => {
    expect(snap(23, 10)).toBe(20);
    expect(snap(26, 10)).toBe(30);
    expect(snap(23.4, 0)).toBe(23);
  });

  it("normaliza la rotación a [0, 360)", () => {
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(360)).toBe(0);
  });

  it("calcula el giro desde el puntero con paso de 15°", () => {
    const c = { x: 0, y: 0 };
    expect(rotationFromPointer(c, { x: 0, y: -10 })).toBe(0);
    expect(rotationFromPointer(c, { x: 10, y: 0 })).toBe(90);
    expect(rotationFromPointer(c, { x: 0, y: 10 })).toBe(180);
    expect(rotationFromPointer(c, { x: -10, y: 0 })).toBe(270);
    expect(rotationFromPointer(c, { x: 10, y: -9 })).toBe(45);
  });

  it("mueve con rejilla y sin salirse del lienzo", () => {
    const t = table();
    expect(moveItem(t, t, { dx: 14, dy: 6 }, canvas, 10)).toMatchObject({ posX: 110, posY: 110 });
    expect(moveItem(t, t, { dx: -500, dy: 900 }, canvas, 10)).toMatchObject({
      posX: 0,
      posY: 530,
    });
  });

  it("clampToCanvas respeta el tamaño del elemento", () => {
    expect(clampToCanvas(table({ posX: 790 }), canvas).posX).toBe(730);
  });

  it("redimensiona con mínimo y aspecto bloqueado", () => {
    const t = table();
    expect(resizeItem(t, { dx: 33, dy: 5 }, { grid: 10, canvas })).toMatchObject({
      width: 100,
      height: 80,
    });
    expect(
      resizeItem(t, { dx: 33, dy: 5 }, { grid: 10, canvas, lockAspect: true }),
    ).toMatchObject({ width: 100, height: 100 });
    expect(resizeItem(t, { dx: -500, dy: -500 }, { grid: 10, canvas }).width).toBe(12);
  });

  it("zoom para ajustar al ancho, acotado", () => {
    expect(fitZoom(400, 800)).toBe(0.5);
    expect(fitZoom(10_000, 800)).toBe(2.5);
    expect(fitZoom(0, 800)).toBe(1);
  });

  it("forma desconocida se trata como rectangular", () => {
    expect(normalizeShape("booth")).toBe("rect");
    expect(normalizeShape("round")).toBe("round");
  });
});

describe("sillas", () => {
  it("una silla por plaza y ninguna en taburetes", () => {
    expect(chairPositions("round", 80, 80, 6)).toHaveLength(6);
    expect(chairPositions("rect", 140, 70, 6)).toHaveLength(6);
    expect(chairPositions("square", 70, 70, 4)).toHaveLength(4);
    expect(chairPositions("bar", 36, 36, 1)).toHaveLength(0);
  });

  it("rectangular de 4 sienta dos por lado largo, sin cabeceras", () => {
    const chairs = chairPositions("rect", 140, 70, 4);
    expect(chairs.filter((c) => c.y < 0)).toHaveLength(2);
    expect(chairs.filter((c) => c.y > 70)).toHaveLength(2);
  });

  it("limita a 16 sillas", () => {
    expect(chairPositions("round", 200, 200, 40)).toHaveLength(16);
  });
});

describe("nextTableName", () => {
  it("continúa la numeración del local", () => {
    expect(nextTableName(["1", "2"], ["1", "2", "T1"])).toBe("3");
  });

  it("usa el prefijo de la zona", () => {
    expect(nextTableName(["T1", "T2"], ["1", "2", "3", "T1", "T2"])).toBe("T3");
  });

  it("zona vacía empieza tras el mayor número sin prefijo", () => {
    expect(nextTableName([], ["1", "7", "T2"])).toBe("8");
  });
});

describe("combinaciones", () => {
  it("propone capacidad perdiendo una plaza por unión", () => {
    expect(
      suggestCombinationCapacity([
        { minCapacity: 2, maxCapacity: 4 },
        { minCapacity: 2, maxCapacity: 4 },
      ]),
    ).toEqual({ minCapacity: 5, maxCapacity: 7 });
  });

  it("depura mesas borradas y combinaciones de una sola mesa", () => {
    const z = zone({
      tables: [table({ id: "a" }), table({ id: "b" })],
      combinations: [
        { id: "c1", name: "A+B", minCapacity: 5, maxCapacity: 7, tableIds: ["a", "b"] },
        { id: "c2", name: "A+X", minCapacity: 5, maxCapacity: 7, tableIds: ["a", "x"] },
      ],
    });
    expect(pruneCombinations(z).map((c) => c.id)).toEqual(["c1"]);
  });
});

describe("validación", () => {
  it("detecta nombres repetidos entre zonas y min > max", () => {
    const layout: FloorLayout = {
      zones: [
        zone({ tables: [table({ id: "a", name: "1" })] }),
        zone({
          id: "z2",
          tables: [table({ id: "b", name: "1" }), table({ id: "c", name: "2", minCapacity: 6 })],
        }),
      ],
    };
    const messages = validateLayout(layout).map((i) => i.message);
    expect(messages).toContain('El nombre de mesa "1" está repetido');
    expect(messages.some((m) => m.includes("mínima supera"))).toBe(true);
  });

  it("un plano correcto no da avisos y pasa el esquema", () => {
    const layout: FloorLayout = {
      zones: [
        zone({
          tables: [table({ id: "a", name: "1" }), table({ id: "b", name: "2" })],
          elements: [
            {
              id: "e1",
              kind: "WALL",
              label: null,
              posX: 0,
              posY: 0,
              width: 200,
              height: 12,
              rotation: 0,
            },
          ],
          combinations: [
            { id: "c", name: "1+2", minCapacity: 5, maxCapacity: 7, tableIds: ["a", "b"] },
          ],
        }),
      ],
    };
    expect(validateLayout(layout)).toEqual([]);
    expect(floorLayoutSchema.safeParse(layout).success).toBe(true);
  });

  it("el esquema rechaza formas desconocidas", () => {
    const bad = { zones: [zone({ tables: [{ ...table(), shape: "star" }] as never })] };
    expect(floorLayoutSchema.safeParse(bad).success).toBe(false);
  });
});

describe("planLayoutSave", () => {
  it("borra lo que desaparece y detecta ids desconocidos", () => {
    const tmp = makeTempId();
    expect(isTempId(tmp)).toBe(true);
    const plan = planLayoutSave(
      { zoneIds: ["z1", "z2"], tableIds: ["a", "b"] },
      {
        zones: [
          zone({ id: "z1", tables: [table({ id: "a" }), table({ id: tmp }), table({ id: "zzz" })] }),
        ],
      },
    );
    expect(plan.zonesToDelete).toEqual(["z2"]);
    expect(plan.tablesToDelete).toEqual(["b"]);
    expect(plan.unknownTableIds).toEqual(["zzz"]);
    expect(plan.unknownZoneIds).toEqual([]);
  });
});

describe("findFreeSpot y duplicateItems", () => {
  it("coloca lo nuevo sin pisar lo que hay", () => {
    const z = zone({ tables: [table({ posX: 20, posY: 20, width: 70, height: 70 })] });
    const spot = findFreeSpot(z, { width: 70, height: 70 });
    expect(spot.posY).toBe(20);
    expect(spot.posX).toBeGreaterThanOrEqual(20 + 70 + 16);
  });

  it("sin hueco devuelve el centro", () => {
    const z = zone({ layoutWidth: 320, layoutHeight: 240, tables: [table({ posX: 0, posY: 0, width: 320, height: 240 })] });
    expect(findFreeSpot(z, { width: 100, height: 100 })).toEqual({ posX: 120, posY: 80 });
  });

  it("duplica con id temporal, desplazado y con nombre siguiente", () => {
    const z = zone({ tables: [table({ id: "t1", name: "S1" })] });
    const { zone: next, newIds } = duplicateItems(z, ["t1"], ["S1", "T1"]);
    expect(newIds).toHaveLength(1);
    const copy = next.tables.find((t) => t.id === newIds[0])!;
    expect(isTempId(copy.id)).toBe(true);
    expect(copy.name).toBe("S2");
    expect(copy.posX).toBe(120);
  });
});
