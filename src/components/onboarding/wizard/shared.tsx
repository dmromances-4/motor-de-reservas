"use client";

import { useEffect, useRef } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function StepHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  // Al cambiar de paso, el foco va al título (lectores de pantalla y teclado).
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <header className="mb-6 sm:mb-8">
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[var(--teal-deep)]">{eyebrow}</p>
      <h1
        ref={ref}
        tabIndex={-1}
        className="font-display mt-2 text-2xl font-semibold leading-tight text-[var(--ink)] outline-none sm:text-3xl"
      >
        {title}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--muted)] sm:text-base">{description}</p>
    </header>
  );
}

export function Card({ children, className, title, description, actions }: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="font-display text-base font-semibold text-[var(--ink)]">{title}</h2>}
            {description && <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

/** Barra inferior con "Atrás" y "Continuar" (fija en móvil). */
export function StepFooter({
  onBack,
  onNext,
  nextLabel = "Continuar",
  pending,
  disabled,
  secondary,
  error,
}: {
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  pending?: boolean;
  disabled?: boolean;
  secondary?: React.ReactNode;
  error?: string | null;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-8 border-t border-[var(--line)] bg-[rgba(246,248,255,0.94)] px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none print:hidden">
      {error && (
        <div className="mb-3">
          <ErrorBox message={error} />
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {onBack && (
            <Button type="button" variant="ghost" onClick={onBack} disabled={pending}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Atrás
            </Button>
          )}
          {secondary}
        </div>
        {onNext && (
          <Button type="button" size="lg" className="px-6 sm:px-8" onClick={onNext} disabled={pending || disabled}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {pending ? "Guardando…" : nextLabel}
            {!pending && <ArrowRight className="h-4 w-4" aria-hidden />}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Botón alternable (chip) accesible. */
export function Chip({ selected, onClick, children, disabled }: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] focus-visible:ring-offset-1 disabled:opacity-50",
        selected
          ? "border-[var(--teal-deep)] bg-[var(--teal-soft)] text-[var(--ink)]"
          : "border-[var(--line-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--teal)]",
      )}
    >
      {children}
    </button>
  );
}

/** Grupo de opciones exclusivas (radio) con aspecto de tarjetas. */
export function OptionGroup<T extends string | number>({
  label,
  value,
  options,
  onChange,
  columns = "sm:grid-cols-3",
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string; hint?: string }>;
  onChange: (value: T) => void;
  columns?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-[var(--ink)]">{label}</legend>
      <div role="radiogroup" className={cn("grid grid-cols-2 gap-2", columns)}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(o.value)}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                selected
                  ? "border-[var(--teal-deep)] bg-[var(--teal-soft)] font-semibold text-[var(--ink)]"
                  : "border-[var(--line-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--teal)]",
              )}
            >
              {o.label}
              {o.hint && <span className="mt-0.5 block text-xs font-normal text-[var(--muted)]">{o.hint}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Contador con − / + y campo numérico. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  label,
  compact = false,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label: string;
  /** Versión estrecha (filas de la sala rápida en móvil). */
  compact?: boolean;
}) {
  const btn = cn(
    "h-10 rounded-full text-lg font-semibold text-[var(--ink)] hover:bg-[var(--bg-2)] disabled:opacity-40",
    compact ? "w-9" : "w-10",
  );
  const clamp = (v: number) => Math.max(min, Math.min(max, Number.isFinite(v) ? Math.round(v) : min));
  return (
    <div className="inline-flex items-center rounded-full border border-[var(--line-strong)] bg-[var(--surface)]">
      <button
        type="button"
        aria-label={`Quitar uno: ${label}`}
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        className={btn}
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className={cn(
          "h-10 bg-transparent text-center",
          compact ? "w-10" : "w-12",
          " text-sm font-semibold text-[var(--ink)] [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none",
        )}
      />
      <button
        type="button"
        aria-label={`Añadir uno: ${label}`}
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        className={btn}
      >
        +
      </button>
    </div>
  );
}
