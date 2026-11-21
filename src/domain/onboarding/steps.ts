/**
 * Pasos del asistente de alta y su progreso. Puro: lo usan el servidor (para
 * decidir dónde retomar) y la UI (barra de pasos).
 */

export const ONBOARDING_STEPS = ["google", "details", "floor", "rules", "widget", "done"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const STEP_LABELS: Record<OnboardingStep, { title: string; short: string; description: string }> = {
  google: {
    title: "Busca tu restaurante",
    short: "Tu local",
    description: "Lo buscamos en Google para rellenar los datos por ti (o lo das de alta a mano).",
  },
  details: {
    title: "Revisa tus datos y horarios",
    short: "Datos y turnos",
    description: "Comprueba la ficha y los turnos de comida y cena que te proponemos.",
  },
  floor: {
    title: "Tu sala en un minuto",
    short: "Sala",
    description: "Dinos cuántas mesas tienes y de cuántas plazas: creamos la sala por ti.",
  },
  rules: {
    title: "Reglas de reserva",
    short: "Reglas",
    description: "Duración, antelación y tamaño de grupo que aceptas online.",
  },
  widget: {
    title: "Personaliza tu widget",
    short: "Widget",
    description: "Tu color y tu logo en la página de reservas.",
  },
  done: {
    title: "¡Listo para recibir reservas!",
    short: "¡Listo!",
    description: "Tu enlace, el código para tu web, el QR y el botón de Google.",
  },
};

export function isOnboardingStep(value: unknown): value is OnboardingStep {
  return typeof value === "string" && (ONBOARDING_STEPS as readonly string[]).includes(value);
}

export function stepIndex(step: OnboardingStep): number {
  return ONBOARDING_STEPS.indexOf(step);
}

export function nextStep(step: OnboardingStep): OnboardingStep {
  return ONBOARDING_STEPS[Math.min(stepIndex(step) + 1, ONBOARDING_STEPS.length - 1)];
}

export function previousStep(step: OnboardingStep): OnboardingStep {
  return ONBOARDING_STEPS[Math.max(stepIndex(step) - 1, 0)];
}

/**
 * Paso al que se puede ir: el actual, cualquiera ya completado o el siguiente
 * al último completado. Evita saltarse pasos obligatorios desde la URL.
 */
export function canVisitStep(
  target: OnboardingStep,
  state: { currentStep: OnboardingStep; completedSteps: readonly string[] },
): boolean {
  if (target === state.currentStep) return true;
  if (state.completedSteps.includes(target)) return true;
  const furthest = Math.max(
    stepIndex(state.currentStep),
    ...state.completedSteps.filter(isOnboardingStep).map((s) => stepIndex(s) + 1),
  );
  return stepIndex(target) <= furthest;
}

/** Marca un paso como hecho y devuelve el nuevo estado (sin duplicados). */
export function completeStep(
  state: { currentStep: OnboardingStep; completedSteps: readonly string[] },
  step: OnboardingStep,
): { currentStep: OnboardingStep; completedSteps: string[] } {
  const completed = [...new Set([...state.completedSteps.filter(isOnboardingStep), step])].sort(
    (a, b) => stepIndex(a as OnboardingStep) - stepIndex(b as OnboardingStep),
  );
  const next = nextStep(step);
  // No retrocede si el usuario ya iba más adelante y ha vuelto a corregir un paso.
  const currentStep = stepIndex(next) > stepIndex(state.currentStep) ? next : state.currentStep;
  return { currentStep, completedSteps: completed };
}

/** Porcentaje de avance para la barra (0–100). */
export function onboardingProgress(completedSteps: readonly string[]): number {
  const countable = ONBOARDING_STEPS.filter((s) => s !== "done");
  const done = countable.filter((s) => completedSteps.includes(s)).length;
  return Math.round((done / countable.length) * 100);
}
