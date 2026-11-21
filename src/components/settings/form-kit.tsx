"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Eye, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Bloque de ajustes con título y descripción. */
export function SettingsSection({
  title,
  description,
  children,
  id,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
  actions?: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className="scroll-mt-24 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={id ? `${id}-title` : undefined} className="font-display text-base font-semibold text-[var(--ink)]">
            {title}
          </h3>
          {description && <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">{description}</p>}
        </div>
        {actions}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

/** Campo con etiqueta, ayuda y error accesibles. */
export function Field({
  label,
  hint,
  error,
  children,
  className,
  htmlFor,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string | null;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => React.ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  const autoId = useId();
  const id = htmlFor ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium text-[var(--ink)]">
        {label}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {hint && (
        <p id={hintId} className="text-xs text-[var(--muted)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

/** Interruptor accesible (role="switch"). */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: React.ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-[var(--ink)]">
          {label}
        </label>
        {description && <p className="mt-0.5 text-xs text-[var(--muted)]">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-[var(--teal-deep)]" : "bg-zinc-300",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-5" : "translate-x-0.5",
          )}
        />
      </button>
    </div>
  );
}

export const selectClass =
  "flex h-11 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus-visible:border-[var(--teal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] disabled:cursor-not-allowed disabled:opacity-60";

export const textareaClass =
  "flex min-h-[96px] w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted-2)] focus-visible:border-[var(--teal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] disabled:cursor-not-allowed disabled:opacity-60";

export function ReadOnlyBanner() {
  return (
    <div
      role="note"
      className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <Eye className="h-4 w-4 shrink-0" aria-hidden />
      Estás viendo los ajustes en modo lectura. Solo un encargado o el propietario pueden cambiarlos.
    </div>
  );
}

type SaveStatus = { kind: "idle" } | { kind: "saved" } | { kind: "error"; message: string };

/**
 * Estado de guardado de un formulario de ajustes: sabe si hay cambios sin
 * guardar (dirty), avisa al salir de la página y muestra el resultado.
 */
export function useSettingsForm<T>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const [saved, setSaved] = useState<string>(() => JSON.stringify(initial));
  const [status, setStatus] = useState<SaveStatus>({ kind: "idle" });
  const [pending, startTransition] = useTransition();
  const dirty = JSON.stringify(values) !== saved;

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function set<K extends keyof T>(key: K, value: T[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setStatus({ kind: "idle" });
  }

  function save(action: (values: T) => Promise<{ ok: true } | { ok: false; error: string }>, validate?: (v: T) => string | null) {
    const problem = validate?.(values);
    if (problem) {
      setStatus({ kind: "error", message: problem });
      return;
    }
    startTransition(async () => {
      const result = await action(values);
      if (result.ok) {
        setSaved(JSON.stringify(values));
        setStatus({ kind: "saved" });
      } else {
        setStatus({ kind: "error", message: result.error });
      }
    });
  }

  function reset() {
    setValues(JSON.parse(saved) as T);
    setStatus({ kind: "idle" });
  }

  return { values, setValues, set, dirty, pending, status, save, reset };
}

/** Barra fija inferior con el estado del guardado y los botones. */
export function SaveBar({
  dirty,
  pending,
  status,
  onSave,
  onReset,
  readOnly,
  label = "Guardar cambios",
}: {
  dirty: boolean;
  pending: boolean;
  status: SaveStatus;
  onSave: () => void;
  onReset: () => void;
  readOnly?: boolean;
  label?: string;
}) {
  if (readOnly) return null;
  return (
    <div className="sticky bottom-0 z-10 -mx-1 mt-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)]/95 px-4 py-3 shadow-soft backdrop-blur sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="flex min-h-5 items-center gap-2 text-sm">
          {status.kind === "error" ? (
            <span className="flex items-center gap-1.5 font-medium text-red-600">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
              {status.message}
            </span>
          ) : status.kind === "saved" && !dirty ? (
            <span className="flex items-center gap-1.5 font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Cambios guardados
            </span>
          ) : dirty ? (
            <span className="text-[var(--ink)]">Tienes cambios sin guardar</span>
          ) : (
            <span className="text-[var(--muted)]">Todo guardado</span>
          )}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onReset} disabled={!dirty || pending}>
            Descartar
          </Button>
          <Button type="button" size="sm" onClick={onSave} disabled={!dirty || pending}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {pending ? "Guardando…" : label}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Convierte el texto de un input numérico opcional a número o null. */
export function numOrNull(value: string): number | null {
  const v = value.trim();
  if (!v) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Euros (texto) ⇄ céntimos. */
export function eurosToCents(value: string): number {
  const n = numOrNull(value);
  return n === null ? 0 : Math.round(n * 100);
}
export function centsToEuros(cents: number): string {
  return cents ? (cents / 100).toFixed(2).replace(/\.00$/, "") : "";
}
