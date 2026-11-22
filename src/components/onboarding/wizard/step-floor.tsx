"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import { AlertTriangle, LayoutGrid, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/settings/form-kit";
import { cn } from "@/lib/utils";
import {
  FLOOR_TEMPLATES,
  MAX_QUICK_TABLES,
  MAX_TABLE_SEATS,
  buildQuickFloorLayout,
  quickFloorProblem,
  summarizeGroups,
  type TableGroup,
} from "@/domain/onboarding/quick-floor";
import { keepFloorAction, saveFloorAction } from "@/app/actions/onboarding";
import type { StepProps } from "./onboarding-wizard";
import { Card, StepFooter, StepHeader, Stepper } from "./shared";

let previewId = 0;
const nextPreviewId = () => `tmp_preview_${++previewId}`;

export function StepFloor({ data, onSaved, onBack }: StepProps) {
  const [mode, setMode] = useState<"tables" | "simple">(data.venue.capacityMode === "simple" && data.floor.tableCount === 0 && data.onboarding.completedSteps.includes("floor") ? "simple" : "tables");
  const [groups, setGroups] = useState<TableGroup[]>(
    data.floor.groups.length ? data.floor.groups : FLOOR_TEMPLATES[1].groups.map((g) => ({ ...g })),
  );
  const [zoneName, setZoneName] = useState(data.floor.zoneName || "Sala");
  const [capacity, setCapacity] = useState(data.venue.totalCapacity || 40);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const summary = summarizeGroups(groups);
  const layout = useMemo(() => buildQuickFloorLayout({ zoneName, groups }, nextPreviewId), [zoneName, groups]);

  const setGroup = (i: number, g: Partial<TableGroup>) => setGroups((list) => list.map((x, j) => (j === i ? { ...x, ...g } : x)));

  function submit() {
    if (mode === "tables") {
      const problem = quickFloorProblem(groups);
      if (problem) return setError(problem);
    }
    setError(null);
    startTransition(async () => {
      const result = await saveFloorAction(
        data.venue.id,
        mode === "tables" ? { mode, zoneName, groups } : { mode, totalCapacity: capacity },
      );
      const problem = onSaved(result);
      if (problem) setError(problem);
    });
  }

  function keep() {
    setError(null);
    startTransition(async () => {
      const problem = onSaved(await keepFloorAction(data.venue.id));
      if (problem) setError(problem);
    });
  }

  return (
    <div>
      <StepHeader
        eyebrow="Paso 3 de 6"
        title="Tu sala en un minuto"
        description="Dinos cuántas mesas tienes y de cuántas plazas. Creamos la sala por ti y así nunca aceptarás más reservas de las que caben. Luego podrás colocarlas en el plano."
      />

      <div className="mb-5 grid grid-cols-2 gap-2 sm:max-w-md" role="radiogroup" aria-label="Cómo gestionas la sala">
        {(
          [
            { value: "tables", label: "Tengo mesas", hint: "Recomendado", icon: LayoutGrid },
            { value: "simple", label: "Solo aforo", hint: "Sin asignar mesas", icon: Users },
          ] as const
        ).map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={mode === o.value}
            onClick={() => setMode(o.value)}
            className={cn(
              "flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
              mode === o.value ? "border-[var(--teal-deep)] bg-[var(--teal-soft)]" : "border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--teal)]",
            )}
          >
            <o.icon className="h-5 w-5 shrink-0 text-[var(--teal-deep)]" aria-hidden />
            <span>
              <span className="block text-sm font-semibold text-[var(--ink)]">{o.label}</span>
              <span className="block text-xs text-[var(--muted)]">{o.hint}</span>
            </span>
          </button>
        ))}
      </div>

      {data.floor.hasCustomLayout && mode === "tables" && (
        <div className="mb-5 flex flex-wrap items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">
            Ya tienes un plano hecho en el editor ({data.floor.tableCount} mesas). Si continúas con la sala rápida lo
            sustituiremos.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={keep} disabled={pending}>
            Conservar mi plano
          </Button>
        </div>
      )}

      {mode === "tables" ? (
        <div className="grid gap-5 lg:grid-cols-5">
          <div className="space-y-5 lg:col-span-2">
            <Card title="Empieza con una plantilla">
              <div className="grid grid-cols-2 gap-2">
                {FLOOR_TEMPLATES.map((t) => {
                  const s = summarizeGroups(t.groups);
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setGroups(t.groups.map((g) => ({ ...g })))}
                      className="rounded-xl border border-[var(--line-strong)] px-3 py-2.5 text-left transition-colors hover:border-[var(--teal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
                    >
                      <span className="block text-sm font-semibold text-[var(--ink)]">{t.label}</span>
                      <span className="block text-xs text-[var(--muted)]">
                        {s.tables} mesas · {s.seats} plazas
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>
            <Card title="Tus mesas" description="Por ejemplo: 6 mesas de 2, 8 de 4 y 2 de 6.">
              <div className="grid grid-cols-[auto_auto_auto_1fr] items-center gap-x-1.5 gap-y-3 text-sm text-[var(--text)] sm:gap-x-2">
                <span className="text-xs font-medium text-[var(--muted)]">Mesas</span>
                <span aria-hidden />
                <span className="text-xs font-medium text-[var(--muted)]">Plazas por mesa</span>
                <span aria-hidden />
                {groups.map((g, i) => (
                  <Fragment key={i}>
                    <Stepper compact label={`Número de mesas del grupo ${i + 1}`} value={g.count} min={0} max={MAX_QUICK_TABLES} onChange={(count) => setGroup(i, { count })} />
                    <span aria-hidden className="text-[var(--muted)]">×</span>
                    <Stepper compact label={`Plazas por mesa del grupo ${i + 1}`} value={g.seats} min={1} max={MAX_TABLE_SEATS} onChange={(seats) => setGroup(i, { seats })} />
                    <span className="flex justify-end">
                      {groups.length > 1 && (
                        <Button type="button" size="sm" variant="ghost" className="px-2" aria-label={`Quitar grupo ${i + 1}`} onClick={() => setGroups((l) => l.filter((_, j) => j !== i))}>
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      )}
                    </span>
                  </Fragment>
                ))}
              </div>
              {groups.length < 10 && (
                <Button type="button" size="sm" variant="outline" className="mt-4" onClick={() => setGroups((l) => [...l, { count: 2, seats: 8 }])}>
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Añadir otro tamaño
                </Button>
              )}
              <Field label="Nombre de la zona" className="mt-5">
                {(p) => <Input {...p} value={zoneName} maxLength={40} onChange={(e) => setZoneName(e.target.value)} />}
              </Field>
            </Card>
          </div>
          <Card className="lg:col-span-3" title="Vista previa" description={`${summary.tables} mesas · ${summary.seats} plazas`}>
            <FloorPreview layout={layout} />
            <p className="mt-3 text-xs text-[var(--muted)]">
              Las mesas se numeran del 1 en adelante. En Mapa de sala podrás moverlas, unir mesas y añadir terraza.
            </p>
          </Card>
        </div>
      ) : (
        <Card title="Aforo" description="Cuántos comensales puedes atender a la vez. Las reservas se aceptan mientras quede aforo en cada franja.">
          <div className="flex items-center gap-3">
            <Stepper label="Aforo total" value={capacity} min={1} max={5000} onChange={setCapacity} />
            <span className="text-sm text-[var(--text)]">comensales</span>
          </div>
        </Card>
      )}

      <StepFooter onBack={onBack} onNext={submit} pending={pending} error={error} nextLabel={mode === "tables" ? "Crear mi sala" : "Continuar"} />
    </div>
  );
}

function FloorPreview({ layout }: { layout: ReturnType<typeof buildQuickFloorLayout> }) {
  const zone = layout.zones[0];
  const height = Math.max(240, zone.tables.reduce((m, t) => Math.max(m, t.posY + t.height), 0) + 40);
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg-2)]">
      <svg
        viewBox={`0 0 ${zone.layoutWidth} ${height}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Plano de ${zone.name} con ${zone.tables.length} mesas`}
      >
        {zone.tables.map((t) => (
          <g key={t.id}>
            <rect
              x={t.posX}
              y={t.posY}
              width={t.width}
              height={t.height}
              rx={t.maxCapacity <= 2 ? 30 : 12}
              fill="#ffffff"
              stroke="#2bb3a6"
              strokeWidth={2}
            />
            <text x={t.posX + t.width / 2} y={t.posY + t.height / 2 - 4} textAnchor="middle" fontSize={16} fontWeight={700} fill="#02071e">
              {t.name}
            </text>
            <text x={t.posX + t.width / 2} y={t.posY + t.height / 2 + 14} textAnchor="middle" fontSize={12} fill="#5c5c70">
              {t.maxCapacity} pax
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
