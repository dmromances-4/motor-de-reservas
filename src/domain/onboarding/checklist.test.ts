import { describe, expect, it } from "vitest";
import { buildChecklist, checklistProgress, shouldShowChecklist, type ChecklistFacts } from "./checklist";

const facts = (over: Partial<ChecklistFacts> = {}): ChecklistFacts => ({
  profileGaps: ["descripción"],
  tableCount: 0,
  capacityMode: "simple",
  teamMembers: 1,
  pendingInvitations: 0,
  realReservations: 0,
  communicationsConfigured: false,
  manualDone: [],
  ...over,
});

describe("checklist Primeros pasos", () => {
  it("un local recién creado tiene todo pendiente", () => {
    const items = buildChecklist(facts(), "casa-pepe");
    expect(items.map((i) => i.id)).toEqual(["profile", "floor", "team", "test", "web", "communications"]);
    expect(checklistProgress(items)).toEqual({ done: 0, total: 6, percent: 0 });
    expect(items.find((i) => i.id === "test")?.href).toBe("/book/casa-pepe");
    expect(items.find((i) => i.id === "profile")?.description).toContain("descripción");
  });

  it("detecta lo completado", () => {
    const items = buildChecklist(
      facts({
        profileGaps: [],
        tableCount: 12,
        pendingInvitations: 1,
        realReservations: 3,
        communicationsConfigured: true,
        manualDone: ["web"],
      }),
      "x",
    );
    expect(checklistProgress(items).percent).toBe(100);
  });

  it("'web' y 'comunicaciones' se pueden marcar a mano", () => {
    expect(buildChecklist(facts(), "x").filter((i) => i.manual).map((i) => i.id)).toEqual(["web", "communications"]);
    const items = buildChecklist(facts({ manualDone: ["communications"] }), "x");
    expect(items.find((i) => i.id === "communications")?.done).toBe(true);
  });

  it("se muestra a locales nuevos hasta ocultarlo o completarlo", () => {
    const now = new Date("2026-11-21T10:00:00Z");
    const base = { hasOnboarding: false, dismissedAt: null, allDone: false, now };
    expect(shouldShowChecklist({ ...base, venueCreatedAt: new Date("2026-11-10T00:00:00Z") })).toBe(true);
    expect(shouldShowChecklist({ ...base, venueCreatedAt: new Date("2025-01-01T00:00:00Z") })).toBe(false);
    expect(
      shouldShowChecklist({ ...base, hasOnboarding: true, venueCreatedAt: new Date("2025-01-01T00:00:00Z") }),
    ).toBe(true);
    expect(shouldShowChecklist({ ...base, hasOnboarding: true, dismissedAt: now, venueCreatedAt: now })).toBe(false);
    expect(shouldShowChecklist({ ...base, hasOnboarding: true, allDone: true, venueCreatedAt: now })).toBe(false);
  });
});
