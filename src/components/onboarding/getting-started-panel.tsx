"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronDown, Circle, FlaskConical, Loader2, Rocket, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GettingStartedData } from "@/domain/onboarding/onboarding-service";
import { STEP_LABELS, stepIndex, ONBOARDING_STEPS } from "@/domain/onboarding/steps";
import {
  createSampleDataAction,
  deleteSampleDataAction,
  dismissChecklistAction,
  setChecklistItemAction,
} from "@/app/actions/onboarding";

export function GettingStartedPanel({ venueId, data }: { venueId: string; data: GettingStartedData }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function run(key: string, fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>) {
    setBusy(key);
    setMessage(null);
    startTransition(async () => {
      const r = await fn();
      setBusy(null);
      setMessage(r.ok ? (r.message ? { kind: "ok", text: r.message } : null) : { kind: "error", text: r.error });
      router.refresh();
    });
  }

  const { progress } = data;
  const step = data.wizardStep;

  return (
    <div className="space-y-4" aria-label="Primeros pasos" role="region">
      {data.wizardPending && step && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--teal)] bg-[var(--teal-soft)] p-4 sm:flex-row sm:items-center sm:p-5">
          <Rocket className="h-6 w-6 shrink-0 text-[var(--teal-deep)]" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-semibold text-[var(--ink)]">Termina de configurar tu restaurante</p>
            <p className="text-sm text-[var(--text)]">
              Vas por el paso {stepIndex(step) + 1} de {ONBOARDING_STEPS.length}: {STEP_LABELS[step].short.toLowerCase()}. Te
              quedan unos minutos para tener tu widget funcionando.
            </p>
          </div>
          <Button asChild>
            <Link href="/onboarding">
              Continuar
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      )}

      {data.visible && (
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-soft">
          <div className="flex items-center gap-3 px-5 py-4">
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="getting-started-list"
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
                <svg viewBox="0 0 36 36" className="h-11 w-11 -rotate-90" aria-hidden>
                  <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--bg-2)" strokeWidth="4" />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.5"
                    fill="none"
                    stroke="var(--teal-deep)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={`${(progress.percent / 100) * 97.4} 97.4`}
                  />
                </svg>
                <span className="absolute text-[0.68rem] font-semibold text-[var(--ink)]">
                  {progress.done}/{progress.total}
                </span>
              </span>
              <span className="min-w-0">
                <span className="font-display block text-base font-semibold text-[var(--ink)]">Primeros pasos</span>
                <span className="block text-sm text-[var(--muted)]">
                  {progress.done === 0
                    ? "Seis tareas para sacar todo el partido al motor de reservas."
                    : `Llevas ${progress.done} de ${progress.total}. ¡Sigue así!`}
                </span>
              </span>
              <ChevronDown className={cn("ml-auto h-5 w-5 shrink-0 text-[var(--muted)] transition-transform", open && "rotate-180")} aria-hidden />
            </button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Ocultar Primeros pasos"
              title="Ocultar"
              disabled={busy === "dismiss"}
              onClick={() => run("dismiss", () => dismissChecklistAction(venueId, true))}
            >
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>

          {open && (
            <div id="getting-started-list" className="border-t border-[var(--line)]">
              <ul className="divide-y divide-[var(--line)]">
                {data.items.map((item) => (
                  <li key={item.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      {item.done ? (
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--teal-deep)]">
                          <Check className="h-3 w-3 text-white" aria-hidden />
                        </span>
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--line-strong)]" aria-hidden />
                      )}
                      <div className="min-w-0">
                        <p className={cn("text-sm font-semibold", item.done ? "text-[var(--muted)] line-through decoration-[var(--line-strong)]" : "text-[var(--ink)]")}>
                          {item.title}
                          <span className="sr-only">{item.done ? " (hecho)" : " (pendiente)"}</span>
                        </p>
                        <p className="text-xs text-[var(--muted)]">{item.description}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
                      {item.manual && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busy === item.id}
                          onClick={() => run(item.id, () => setChecklistItemAction(venueId, item.id, !item.done))}
                        >
                          {item.done ? "Desmarcar" : "Ya está hecho"}
                        </Button>
                      )}
                      {!item.done && (
                        <Button asChild size="sm" variant="outline">
                          <Link href={item.href} target={item.id === "test" ? "_blank" : undefined}>
                            {item.cta}
                          </Link>
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <SampleDataBar venueId={venueId} data={data} busy={busy} run={run} />
            </div>
          )}
        </section>
      )}

      {!data.visible && data.sampleData && (
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
          <SampleDataBar venueId={venueId} data={data} busy={busy} run={run} />
        </section>
      )}

      {message && (
        <p role={message.kind === "error" ? "alert" : "status"} className={cn("text-sm", message.kind === "error" ? "text-red-600" : "text-[var(--teal-deep)]")}>
          {message.text}
        </p>
      )}
    </div>
  );
}

function SampleDataBar({
  venueId,
  data,
  busy,
  run,
}: {
  venueId: string;
  data: GettingStartedData;
  busy: string | null;
  run: (key: string, fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>) => void;
}) {
  const sample = data.sampleData;
  return (
    <div className="flex flex-col gap-3 rounded-b-2xl bg-[var(--bg-2)] px-5 py-4 sm:flex-row sm:items-center">
      <FlaskConical className="hidden h-5 w-5 shrink-0 text-[var(--indigo)] sm:block" aria-hidden />
      <p className="min-w-0 flex-1 text-sm text-[var(--text)]">
        {sample ? (
          <>
            Tienes <strong>{sample.reservations} reservas</strong> y {sample.guests} clientes de ejemplo. Sus emails son
            ficticios (@demo.invalid): nunca se les envía nada.
          </>
        ) : (
          <>¿Quieres ver cómo queda el panel con reservas? Crea unas de prueba y bórralas cuando quieras.</>
        )}
      </p>
      {sample ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy === "sample"}
          onClick={() => run("sample", () => deleteSampleDataAction(venueId))}
        >
          {busy === "sample" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Trash2 className="h-3.5 w-3.5" aria-hidden />}
          Borrar datos de ejemplo
        </Button>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={busy === "sample"}
          onClick={() => run("sample", () => createSampleDataAction(venueId))}
        >
          {busy === "sample" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FlaskConical className="h-3.5 w-3.5" aria-hidden />}
          Rellenar con reservas de prueba
        </Button>
      )}
    </div>
  );
}
