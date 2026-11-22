"use client";

import { useState, useTransition } from "react";
import { Toggle } from "@/components/settings/form-kit";
import {
  DURATION_OPTIONS,
  MAX_ADVANCE_OPTIONS,
  MIN_ADVANCE_OPTIONS,
} from "@/domain/onboarding/wizard-schemas";
import { saveRulesAction } from "@/app/actions/onboarding";
import type { StepProps } from "./onboarding-wizard";
import { Card, OptionGroup, StepFooter, StepHeader, Stepper } from "./shared";

function durationLabel(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Añade el valor actual a las opciones si no es uno de los predefinidos. */
function withCurrent<T extends { label: string }>(options: readonly T[], current: T, has: (o: T) => boolean): T[] {
  return options.some(has) ? [...options] : [...options, current];
}

export function StepRules({ data, onSaved, onBack }: StepProps) {
  const [values, setValues] = useState(data.rules);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof typeof values>(k: K, v: (typeof values)[K]) => setValues((s) => ({ ...s, [k]: v }));

  const durations = withCurrent(
    DURATION_OPTIONS.map((m) => ({ value: m, label: durationLabel(m) })),
    { value: values.durationMinutes, label: durationLabel(values.durationMinutes) },
    (o) => o.value === values.durationMinutes,
  );
  const minOptions = withCurrent(
    MIN_ADVANCE_OPTIONS.map((o) => ({ value: o.minutes, label: o.label })),
    { value: values.minAdvanceMinutes, label: `${values.minAdvanceMinutes} min` },
    (o) => o.value === values.minAdvanceMinutes,
  );
  const maxOptions = withCurrent(
    MAX_ADVANCE_OPTIONS.map((o) => ({ value: o.days, label: o.label })),
    { value: values.maxAdvanceDays, label: `${values.maxAdvanceDays} días` },
    (o) => o.value === values.maxAdvanceDays,
  );

  function submit() {
    setError(null);
    startTransition(async () => {
      const problem = onSaved(await saveRulesAction(data.venue.id, values));
      if (problem) setError(problem);
    });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <StepHeader
        eyebrow="Paso 4 de 6"
        title="Reglas de reserva"
        description="Cómo quieres recibir las reservas online. Te proponemos lo más habitual: cámbialo si lo necesitas."
      />
      <div className="space-y-5">
        <Card>
          <OptionGroup
            label="¿Cuánto dura una reserva?"
            value={values.durationMinutes}
            options={durations}
            onChange={(v) => set("durationMinutes", v)}
            columns="sm:grid-cols-4"
          />
          <p className="mt-2 text-xs text-[var(--muted)]">
            La mesa se considera ocupada durante este tiempo. Podrás ajustarlo por turno o por tamaño de grupo en Ajustes.
          </p>
        </Card>
        <Card>
          <div className="space-y-6">
            <OptionGroup
              label="Antelación mínima"
              value={values.minAdvanceMinutes}
              options={minOptions}
              onChange={(v) => set("minAdvanceMinutes", v)}
            />
            <OptionGroup
              label="Se puede reservar con hasta"
              value={values.maxAdvanceDays}
              options={maxOptions}
              onChange={(v) => set("maxAdvanceDays", v)}
            />
          </div>
        </Card>
        <Card>
          <p className="text-sm font-medium text-[var(--ink)]" id="max-online-label">
            Tamaño máximo de grupo online
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Stepper label="Tamaño máximo de grupo online" value={values.maxOnlinePartySize} min={1} max={50} onChange={(v) => set("maxOnlinePartySize", v)} />
            <span className="text-sm text-[var(--text)]">comensales</span>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">Los grupos más grandes verán tu teléfono para llamar.</p>
        </Card>
        <Card>
          <Toggle
            label="Revisar cada reserva antes de confirmarla"
            description={
              values.requiresManualValidation
                ? "Las reservas online entran como pendientes y el cliente recibe “Reserva recibida”. Tú las confirmas desde el panel."
                : "Las reservas online se confirman al momento (recomendado: es lo que más convierte)."
            }
            checked={values.requiresManualValidation}
            onChange={(v) => set("requiresManualValidation", v)}
          />
        </Card>
      </div>
      <StepFooter onBack={onBack} onNext={submit} pending={pending} error={error} />
    </div>
  );
}
