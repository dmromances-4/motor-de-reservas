import { describe, expect, it } from "vitest";
import { rankTableSuggestions } from "./table-optimizer";

const tables = [
  { id: "a", name: "S1", minCapacity: 2, maxCapacity: 2 },
  { id: "b", name: "S2", minCapacity: 2, maxCapacity: 4 },
  { id: "c", name: "T1", minCapacity: 2, maxCapacity: 4, onlineBookable: false },
  { id: "d", name: "S6", minCapacity: 4, maxCapacity: 6 },
];

describe("rankTableSuggestions", () => {
  it("prefiere la mesa con las plazas justas", () => {
    const [best] = rankTableSuggestions({ partySize: 2, tables });
    expect(best.tableIds).toEqual(["a"]);
    expect(best.rationale).toContain("Ajustada");
  });

  it("para una reserva evita las mesas guardadas para walk-in", () => {
    const ranked = rankTableSuggestions({ partySize: 4, tables });
    expect(ranked.map((s) => s.label)).toEqual(["S2", "T1", "S6"]);
  });

  it("para un walk-in prefiere las mesas guardadas para walk-in", () => {
    const ranked = rankTableSuggestions({ partySize: 4, tables, forWalkIn: true });
    expect(ranked[0].label).toBe("T1");
    expect(ranked[0].rationale).toContain("walk-in");
  });

  it("una combinación pierde frente a una mesa sola equivalente pero aparece si no hay otra", () => {
    const combinations = [{ id: "x", tableIds: ["a", "b"], maxCapacity: 6 }];
    const withSingle = rankTableSuggestions({ partySize: 6, tables, combinations });
    expect(withSingle[0].label).toBe("S6");
    expect(withSingle[1]).toMatchObject({ kind: "combination", label: "S1 + S2", combinationId: "x" });

    const onlyCombo = rankTableSuggestions({ partySize: 6, tables: [], combinations });
    expect(onlyCombo).toHaveLength(1);
  });

  it("limita el número de sugerencias", () => {
    expect(rankTableSuggestions({ partySize: 2, tables, limit: 2 })).toHaveLength(2);
  });
});
