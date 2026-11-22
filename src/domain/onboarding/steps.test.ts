import { describe, expect, it } from "vitest";
import { canVisitStep, completeStep, nextStep, onboardingProgress, previousStep } from "./steps";

describe("pasos del asistente", () => {
  it("avanza y retrocede dentro de los límites", () => {
    expect(nextStep("google")).toBe("details");
    expect(nextStep("done")).toBe("done");
    expect(previousStep("google")).toBe("google");
    expect(previousStep("floor")).toBe("details");
  });

  it("completar un paso pasa al siguiente sin duplicar", () => {
    const s1 = completeStep({ currentStep: "google", completedSteps: [] }, "google");
    expect(s1).toEqual({ currentStep: "details", completedSteps: ["google"] });
    const s2 = completeStep(s1, "google");
    expect(s2.completedSteps).toEqual(["google"]);
  });

  it("corregir un paso anterior no hace retroceder el avance", () => {
    const state = { currentStep: "rules" as const, completedSteps: ["google", "details", "floor"] };
    expect(completeStep(state, "details").currentStep).toBe("rules");
  });

  it("no deja saltarse pasos desde la URL", () => {
    const state = { currentStep: "details" as const, completedSteps: ["google"] };
    expect(canVisitStep("google", state)).toBe(true);
    expect(canVisitStep("details", state)).toBe(true);
    expect(canVisitStep("widget", state)).toBe(false);
  });

  it("calcula el progreso sin contar el paso final", () => {
    expect(onboardingProgress([])).toBe(0);
    expect(onboardingProgress(["google", "details", "floor", "rules", "widget"])).toBe(100);
    expect(onboardingProgress(["google"])).toBe(20);
  });
});
