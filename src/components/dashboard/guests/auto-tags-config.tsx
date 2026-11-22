"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { recalculateCrmAction, updateAutoTagConfigAction } from "@/app/actions/guest-crm";
import { AUTO_TAG_META, type AutoTagConfigs, type AutoTagRule } from "@/domain/crm/auto-tags";
import { TagChip } from "./modal";

export type AutoTagView = {
  rule: AutoTagRule;
  name: string;
  color: string;
  count: number;
  config: AutoTagConfigs[AutoTagRule];
  examples: { id: string; name: string; reason: string | null }[];
};

type NumField = { key: string; label: string; suffix: string; min: number; max: number; nullable?: boolean; euros?: boolean };

const FIELDS: Record<AutoTagRule, NumField[]> = {
  VIP: [
    { key: "minVisits", label: "Visitas", suffix: "o más", min: 1, max: 1000, nullable: true },
    { key: "minSpendCents", label: "Gasto acumulado", suffix: "€ o más", min: 1, max: 1_000_000, nullable: true, euros: true },
  ],
  REGULAR: [
    { key: "minVisits", label: "Visitas", suffix: "o más", min: 2, max: 365 },
    { key: "windowDays", label: "En los últimos", suffix: "días", min: 7, max: 1095 },
  ],
  AT_RISK: [
    { key: "minVisits", label: "Con al menos", suffix: "visitas", min: 1, max: 1000 },
    { key: "inactiveDays", label: "Sin volver en", suffix: "días", min: 14, max: 1095 },
  ],
  NEW: [{ key: "windowDays", label: "Primera visita hace como mucho", suffix: "días", min: 1, max: 365 }],
  NO_SHOW_REPEAT: [{ key: "minNoShows", label: "No-shows", suffix: "o más", min: 1, max: 100 }],
};

function RuleCard({ tag, canManage }: { tag: AutoTagView; canManage: boolean }) {
  const router = useRouter();
  const [config, setConfig] = useState<Record<string, number | boolean | null>>(
    tag.config as unknown as Record<string, number | boolean | null>,
  );
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = JSON.stringify(config) !== JSON.stringify(tag.config);

  function save() {
    setMsg(null);
    startTransition(async () => {
      const res = await updateAutoTagConfigAction(tag.rule, config);
      if (!res.ok) return setMsg({ ok: false, text: res.error });
      setMsg({ ok: true, text: `Guardado y recalculado (${res.data?.guests ?? 0} clientes revisados)` });
      router.refresh();
    });
  }

  const meta = AUTO_TAG_META[tag.rule];
  return (
    <section
      aria-labelledby={`rule-${tag.rule}`}
      className="flex min-w-0 flex-col rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={`rule-${tag.rule}`} className="flex flex-wrap items-center gap-2">
            <TagChip tag={{ name: tag.name, color: tag.color }} />
            <span className="text-sm font-semibold tabular-nums text-[var(--ink)]">
              {tag.count} {tag.count === 1 ? "cliente" : "clientes"}
            </span>
          </h3>
          <p className="mt-1 text-sm text-[var(--muted)]">{meta.description}</p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={!!config.enabled}
            disabled={!canManage}
            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
          />
          Activa
        </label>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {FIELDS[tag.rule].map((f) => {
          const raw = config[f.key] as number | null;
          const shown = raw == null ? "" : f.euros ? raw / 100 : raw;
          return (
            <div key={f.key} className="space-y-1">
              <label htmlFor={`${tag.rule}-${f.key}`} className="text-xs font-medium text-[var(--muted)]">
                {f.label}
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id={`${tag.rule}-${f.key}`}
                  type="number"
                  min={f.min}
                  max={f.max}
                  disabled={!canManage || !config.enabled}
                  value={shown}
                  placeholder={f.nullable ? "No usar" : undefined}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "") return setConfig({ ...config, [f.key]: f.nullable ? null : f.min });
                    const n = Math.max(f.min, Math.min(f.max, Math.floor(Number(v))));
                    setConfig({ ...config, [f.key]: f.euros ? n * 100 : n });
                  }}
                  className="h-10 w-28"
                />
                <span className="text-sm text-[var(--muted)]">{f.suffix}</span>
              </div>
            </div>
          );
        })}
      </div>
      {tag.rule === "VIP" && (
        <p className="mt-2 text-xs text-[var(--muted)]">Se aplica si alcanza cualquiera de los dos umbrales. Deja uno vacío para no usarlo.</p>
      )}

      {tag.examples.length > 0 && (
        <div className="mt-4 border-t border-[var(--line)] pt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted-2)]">Ejemplos</p>
          <ul className="mt-1 space-y-1 text-sm">
            {tag.examples.map((e) => (
              <li key={e.id} className="truncate">
                <a href={`/dashboard/guests/${e.id}`} className="font-medium text-[var(--ink)] hover:underline">
                  {e.name}
                </a>
                <span className="text-[var(--muted)]"> — {e.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        {msg ? (
          <p role="status" className={msg.ok ? "text-xs text-emerald-700" : "text-xs text-red-600"}>
            {msg.text}
          </p>
        ) : (
          <span />
        )}
        {canManage && (
          <Button type="button" size="sm" disabled={!dirty || pending} onClick={save}>
            {pending ? "Guardando…" : "Guardar"}
          </Button>
        )}
      </div>
    </section>
  );
}

export function AutoTagsConfig({ tags, canManage }: { tags: AutoTagView[]; canManage: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState("");
  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await recalculateCrmAction();
                setMsg(res.ok ? `Recalculado: ${res.data?.guests ?? 0} clientes, ${res.data?.tagsAdded ?? 0} etiquetas añadidas y ${res.data?.tagsRemoved ?? 0} quitadas` : res.error);
                router.refresh();
              })
            }
          >
            <RefreshCw className={pending ? "h-4 w-4 animate-spin" : "h-4 w-4"} aria-hidden />
            Recalcular ahora
          </Button>
          {msg && (
            <p role="status" className="text-sm text-[var(--muted)]">
              {msg}
            </p>
          )}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {tags.map((t) => (
          <RuleCard key={t.rule} tag={t} canManage={canManage} />
        ))}
      </div>
    </div>
  );
}
