"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Wordmark } from "@/components/ui/wordmark";
import { cn } from "@/lib/utils";
import type { WizardData } from "@/domain/onboarding/onboarding-service";
import {
  ONBOARDING_STEPS,
  STEP_LABELS,
  canVisitStep,
  nextStep,
  onboardingProgress,
  previousStep,
  stepIndex,
  type OnboardingStep,
} from "@/domain/onboarding/steps";
import { goToStepAction, type WizardResult } from "@/app/actions/onboarding";
import { StepGoogle } from "./step-google";
import { StepDetails } from "./step-details";
import { StepFloor } from "./step-floor";
import { StepRules } from "./step-rules";
import { StepWidget } from "./step-widget";
import { StepDone } from "./step-done";

export type StepProps = {
  data: WizardData;
  /** Guarda el resultado de una acción y avanza al siguiente paso. */
  onSaved: (result: WizardResult) => string | null;
  onBack: () => void;
};

export function OnboardingWizard({
  initialData,
  placesEnabled,
  userName,
  isSuperAdmin,
}: {
  initialData: WizardData | null;
  placesEnabled: boolean;
  userName: string;
  isSuperAdmin: boolean;
}) {
  const [data, setData] = useState<WizardData | null>(initialData);
  const [step, setStep] = useState<OnboardingStep>(
    initialData ? (initialData.onboarding.completedAt ? "done" : initialData.onboarding.currentStep) : "google",
  );
  const [, startTransition] = useTransition();

  const state = data?.onboarding ?? { currentStep: "google" as const, completedSteps: [] as string[] };
  const progress = step === "done" ? 100 : onboardingProgress(state.completedSteps);

  function go(target: OnboardingStep) {
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (data) {
      const venueId = data.venue.id;
      startTransition(async () => {
        const r = await goToStepAction(venueId, target);
        if (r.ok) setData(r.data);
      });
    }
  }

  function onSaved(result: WizardResult): string | null {
    if (!result.ok) return result.error;
    setData(result.data);
    setStep(nextStep(step));
    window.scrollTo({ top: 0, behavior: "smooth" });
    return null;
  }

  const onBack = () => go(previousStep(step));
  const props = data ? { data, onSaved, onBack } : null;

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <header className="border-b border-[var(--line)] bg-[var(--surface)] print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="shrink-0" aria-label="Inicio">
            <Wordmark />
          </Link>
          <div className="flex min-w-0 items-center gap-3 text-sm">
            {data && (
              <span className="hidden truncate font-medium text-[var(--ink)] sm:inline" title={data.venue.name}>
                {data.venue.name}
              </span>
            )}
            {isSuperAdmin && (
              <Link href="/dashboard/admin" className="text-[var(--muted)] underline-offset-4 hover:underline">
                Admin
              </Link>
            )}
            {data && (
              <Link
                href="/dashboard"
                className="shrink-0 font-semibold text-[var(--teal-deep)] underline-offset-4 hover:underline"
              >
                {step === "done" ? "Ir al panel" : "Terminar más tarde"}
              </Link>
            )}
          </div>
        </div>
        <nav aria-label="Pasos de la configuración" className="mx-auto max-w-5xl px-4 pb-3 sm:px-6">
          <p className="mb-2 text-xs text-[var(--muted)] sm:hidden">
            Paso {stepIndex(step) + 1} de {ONBOARDING_STEPS.length} · {STEP_LABELS[step].short}
          </p>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-2)] sm:hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label="Progreso de la configuración"
          >
            <div className="h-full rounded-full bg-[var(--teal)] transition-all" style={{ width: `${Math.max(6, progress)}%` }} />
          </div>
          <ol className="hidden items-center gap-1 sm:flex">
            {ONBOARDING_STEPS.map((s, i) => {
              const done = state.completedSteps.includes(s) || (s === "done" && Boolean(data?.onboarding.completedAt));
              const current = s === step;
              const reachable = Boolean(data) && canVisitStep(s, state);
              return (
                <li key={s} className="flex flex-1 items-center gap-1">
                  <button
                    type="button"
                    disabled={!reachable || current}
                    onClick={() => go(s)}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "group flex w-full items-center gap-2 rounded-full px-2 py-1.5 text-left text-xs font-medium transition-colors",
                      current ? "bg-[var(--teal-soft)] text-[var(--ink)]" : "text-[var(--muted)]",
                      reachable && !current && "hover:bg-[var(--bg-2)] hover:text-[var(--ink)]",
                      !reachable && "cursor-default opacity-60",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[0.7rem] font-semibold",
                        done
                          ? "border-[var(--teal-deep)] bg-[var(--teal-deep)] text-white"
                          : current
                            ? "border-[var(--teal-deep)] bg-[var(--surface)] text-[var(--teal-deep)]"
                            : "border-[var(--line-strong)] bg-[var(--surface)]",
                      )}
                      aria-hidden
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                    </span>
                    <span className="truncate">
                      {STEP_LABELS[s].short}
                      {done && <span className="sr-only"> (hecho)</span>}
                    </span>
                  </button>
                  {i < ONBOARDING_STEPS.length - 1 && <span aria-hidden className="h-px w-3 shrink-0 bg-[var(--line-strong)]" />}
                </li>
              );
            })}
          </ol>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
        {step === "google" || !props ? (
          <StepGoogle
            data={data}
            placesEnabled={placesEnabled}
            userName={userName}
            onSaved={(r) => {
              if (!r.ok) return r.error;
              setData(r.data);
              setStep("details");
              window.scrollTo({ top: 0, behavior: "smooth" });
              return null;
            }}
          />
        ) : step === "details" ? (
          <StepDetails {...props} />
        ) : step === "floor" ? (
          <StepFloor {...props} />
        ) : step === "rules" ? (
          <StepRules {...props} />
        ) : step === "widget" ? (
          <StepWidget {...props} />
        ) : (
          <StepDone {...props} />
        )}
      </main>
    </div>
  );
}
