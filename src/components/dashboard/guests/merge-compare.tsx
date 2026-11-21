"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GitMerge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { mergeGuestsAction } from "@/app/actions/guest-crm";
import { MERGE_FIELD_LABELS, MERGE_FIELDS, type MergeChoices, type MergeField } from "@/domain/crm/merge";
import { TagChip } from "./modal";
import { GuestAvatar } from "./guest-avatar";
import { cn } from "@/lib/utils";

export type CompareGuest = {
  id: string;
  firstName: string;
  lastName: string | null;
  values: Record<MergeField, string | null>;
  reservations: number;
  notes: number;
  visits: number;
  createdAt: string;
  tags: { id: string; name: string; color: string }[];
};

export function MergeCompare({ a, b }: { a: CompareGuest; b: CompareGuest }) {
  const router = useRouter();
  // Por defecto se conserva el que tiene más historial.
  const [primaryId, setPrimaryId] = useState(
    b.reservations > a.reservations || (b.reservations === a.reservations && b.createdAt < a.createdAt) ? b.id : a.id,
  );
  const primary = primaryId === a.id ? a : b;
  const secondary = primaryId === a.id ? b : a;
  const [choices, setChoices] = useState<MergeChoices>({});
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const pick = (field: MergeField): "primary" | "secondary" =>
    choices[field] ?? (!primary.values[field] && secondary.values[field] ? "secondary" : "primary");

  const tagUnion = useMemo(() => {
    const m = new Map<string, { id: string; name: string; color: string }>();
    for (const t of [...a.tags, ...b.tags]) m.set(t.id, t);
    return [...m.values()];
  }, [a.tags, b.tags]);

  function changePrimary(id: string) {
    setPrimaryId(id);
    setChoices({});
  }

  function merge() {
    setError("");
    const resolved: MergeChoices = {};
    for (const f of MERGE_FIELDS) resolved[f] = pick(f);
    startTransition(async () => {
      const res = await mergeGuestsAction(primary.id, secondary.id, resolved);
      if (!res.ok) return setError(res.error);
      router.push(`/dashboard/guests/${primary.id}`);
    });
  }

  const name = (g: CompareGuest) => `${g.firstName} ${g.lastName ?? ""}`.trim();

  return (
    <div className="space-y-5">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-[var(--ink)]">¿Qué ficha se conserva?</legend>
        {[a, b].map((g) => (
          <label
            key={g.id}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-[var(--teal)]",
              primaryId === g.id ? "border-[var(--teal)] bg-[var(--teal-soft)]" : "border-[var(--line)] bg-[var(--surface)]",
            )}
          >
            <input type="radio" name="primary" className="sr-only" checked={primaryId === g.id} onChange={() => changePrimary(g.id)} />
            <GuestAvatar id={g.id} firstName={g.firstName} lastName={g.lastName} />
            <div className="min-w-0 text-sm">
              <p className="font-medium text-[var(--ink)]">{name(g)}</p>
              <p className="text-xs text-[var(--muted)]">
                {g.reservations} reservas · {g.visits} visitas · {g.notes} notas · alta{" "}
                {new Date(g.createdAt).toLocaleDateString("es-ES")}
              </p>
            </div>
            {primaryId === g.id && (
              <span className="ml-auto rounded-full bg-[var(--ink)] px-2 py-0.5 text-xs font-semibold text-white">Se conserva</span>
            )}
          </label>
        ))}
      </fieldset>

      <div className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
        <table className="w-full min-w-[560px] text-sm">
          <caption className="sr-only">Elige qué dato conservar en cada campo</caption>
          <thead className="border-b border-[var(--line)] bg-[var(--bg)] text-left text-xs uppercase tracking-wide text-[var(--muted)]">
            <tr>
              <th scope="col" className="px-4 py-2.5">Campo</th>
              <th scope="col" className="px-4 py-2.5">{name(primary)} (se conserva)</th>
              <th scope="col" className="px-4 py-2.5">{name(secondary)}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {MERGE_FIELDS.map((f) => {
              const pv = primary.values[f];
              const sv = secondary.values[f];
              const same = (pv ?? "") === (sv ?? "");
              const choice = pick(f);
              const cell = (side: "primary" | "secondary", value: string | null) => (
                <td className="px-4 py-2.5">
                  {same ? (
                    <span className={cn(!value && "text-[var(--muted-2)]")}>{value || "—"}</span>
                  ) : (
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name={`field-${f}`}
                        checked={choice === side}
                        onChange={() => setChoices((c) => ({ ...c, [f]: side }))}
                        disabled={!value && side === "secondary"}
                      />
                      <span className={cn(choice === side ? "font-medium text-[var(--ink)]" : "text-[var(--muted)]", !value && "italic")}>
                        {value || "vacío"}
                      </span>
                    </label>
                  )}
                </td>
              );
              return (
                <tr key={f} className={cn(!same && "bg-amber-50/40")}>
                  <th scope="row" className="px-4 py-2.5 text-left font-medium text-[var(--muted)]">
                    {MERGE_FIELD_LABELS[f]}
                  </th>
                  {cell("primary", pv)}
                  {cell("secondary", sv)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-4 text-sm text-[var(--text)]">
        <p className="font-medium text-[var(--ink)]">Al fusionar:</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          <li>
            {secondary.reservations} {secondary.reservations === 1 ? "reserva pasa" : "reservas pasan"} y {secondary.notes}{" "}
            {secondary.notes === 1 ? "nota pasa" : "notas pasan"} a {name(primary)}.
          </li>
          <li>Se unen preferencias, alergias, notas generales, gasto del TPV y campañas recibidas.</li>
          <li>El consentimiento que queda es la decisión más reciente del cliente.</li>
          <li>La ficha de {name(secondary)} se elimina. Esta acción no se puede deshacer.</li>
        </ul>
        {tagUnion.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <span className="mr-1">Etiquetas:</span>
            {tagUnion.map((t) => (
              <TagChip key={t.id} tag={t} />
            ))}
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="button" onClick={merge} disabled={pending}>
          <GitMerge className="h-4 w-4" aria-hidden />
          {pending ? "Fusionando…" : `Fusionar en ${name(primary)}`}
        </Button>
      </div>
    </div>
  );
}
