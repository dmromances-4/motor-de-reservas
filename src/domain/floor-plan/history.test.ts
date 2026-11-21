import { describe, expect, it } from "vitest";
import {
  HISTORY_LIMIT,
  applyChange,
  canRedo,
  canUndo,
  commit,
  createHistory,
  redo,
  undo,
} from "./history";

describe("historial del editor", () => {
  it("deshace y rehace cambios", () => {
    let h = createHistory(1);
    h = applyChange(h, 2);
    h = applyChange(h, 3);
    expect(h.present).toBe(3);
    h = undo(h);
    expect(h.present).toBe(2);
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(h.present).toBe(3);
    expect(canRedo(h)).toBe(false);
  });

  it("un cambio nuevo borra el futuro", () => {
    let h = createHistory("a");
    h = applyChange(h, "b");
    h = undo(h);
    h = applyChange(h, "c");
    expect(canRedo(h)).toBe(false);
    expect(h.past).toEqual(["a"]);
  });

  it("los cambios transitorios (arrastre) cuentan como un solo paso", () => {
    let h = createHistory({ x: 0 });
    const start = h.present;
    h = applyChange(h, { x: 1 }, { transient: true });
    h = applyChange(h, { x: 2 }, { transient: true });
    h = applyChange(h, { x: 3 }, { transient: true });
    expect(h.past).toHaveLength(0);
    expect(canUndo(h)).toBe(true);
    h = commit(h);
    expect(h.past).toEqual([start]);
    h = undo(h);
    expect(h.present).toBe(start);
  });

  it("deshacer en mitad de un arrastre vuelve al estado previo", () => {
    let h = createHistory(0);
    h = applyChange(h, 5, { transient: true });
    h = undo(h);
    expect(h.present).toBe(0);
  });

  it("commit sin cambios no añade pasos", () => {
    const h = commit(createHistory(1));
    expect(h.past).toHaveLength(0);
    expect(canUndo(h)).toBe(false);
  });

  it("limita la longitud del historial", () => {
    let h = createHistory(0);
    for (let i = 1; i <= HISTORY_LIMIT + 20; i++) h = applyChange(h, i);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });
});
