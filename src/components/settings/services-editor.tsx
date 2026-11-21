"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DAY_LABELS,
  DAY_SHORT,
  SERVICE_COLORS,
  SERVICE_PRESETS,
  WEEK_ORDER,
  scheduleDayProblem,
} from "@/domain/venue/schedules";
import { timeToMinutes } from "@/domain/availability/rules";
import {
  createServiceAction,
  deleteServiceAction,
  reorderServicesAction,
  updateServiceAction,
} from "@/app/actions/settings";
import { Field, SaveBar, SettingsSection, Toggle, selectClass, useSettingsForm } from "./form-kit";
import { cn } from "@/lib/utils";

export type ServiceView = {
  id: string;
  name: string;
  durationMinutes: number;
  slotIntervalMinutes: number | null;
  color: string | null;
  isActive: boolean;
  schedules: Array<{
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    lastBookingTime: string | null;
    isActive: boolean;
  }>;
};

type DayState = { dayOfWeek: number; isActive: boolean; openTime: string; closeTime: string; lastBookingTime: string };

function toDays(service: ServiceView): DayState[] {
  const ref = service.schedules.find((s) => s.isActive) ?? service.schedules[0];
  return WEEK_ORDER.map((dayOfWeek) => {
    const s = service.schedules.find((x) => x.dayOfWeek === dayOfWeek);
    return {
      dayOfWeek,
      isActive: s?.isActive ?? false,
      openTime: s?.openTime ?? ref?.openTime ?? "13:00",
      closeTime: s?.closeTime ?? ref?.closeTime ?? "16:00",
      lastBookingTime: s?.lastBookingTime ?? "",
    };
  });
}

// Eje del gráfico semanal: de 07:00 a 03:00 del día siguiente.
const AXIS_START = 7 * 60;
const AXIS_SPAN = 20 * 60;
function axisPos(time: string): number {
  let m = timeToMinutes(time) - AXIS_START;
  if (m < 0) m += 24 * 60;
  return Math.min(100, Math.max(0, (m / AXIS_SPAN) * 100));
}

function WeekOverview({ services }: { services: ServiceView[] }) {
  const active = services.filter((s) => s.isActive);
  const hours = [8, 11, 14, 17, 20, 23, 2];
  return (
    <div className="relative overflow-x-auto">
      <div className="min-w-[560px]" role="table" aria-label="Resumen semanal de servicios">
        <div className="mb-1 ml-12 flex justify-between text-[0.65rem] text-[var(--muted-2)]" aria-hidden>
          {hours.map((h) => (
            <span key={h}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>
        {WEEK_ORDER.map((day) => (
          <div key={day} role="row" className="flex items-center gap-2 py-1">
            <span role="rowheader" className="w-10 text-xs font-medium text-[var(--text)]">
              {DAY_SHORT[day]}
            </span>
            <div role="cell" className="relative h-6 flex-1 rounded-md bg-[var(--bg-2)]">
              {active.flatMap((service) =>
                service.schedules
                  .filter((s) => s.dayOfWeek === day && s.isActive)
                  .map((s) => {
                    const left = axisPos(s.openTime);
                    const right = axisPos(s.closeTime);
                    const width = Math.max(2, (right > left ? right : 100) - left);
                    return (
                      <span
                        key={`${service.id}-${day}`}
                        title={`${service.name}: ${s.openTime}–${s.closeTime}`}
                        className="absolute inset-y-0.5 flex items-center overflow-hidden rounded px-1.5 text-[0.65rem] font-semibold text-white"
                        style={{ left: `${left}%`, width: `${width}%`, backgroundColor: service.color ?? "#0ea5e9" }}
                      >
                        <span className="truncate">
                          {service.name} {s.openTime}–{s.closeTime}
                        </span>
                      </span>
                    );
                  }),
              )}
            </div>
          </div>
        ))}
        {active.length === 0 && <p className="mt-2 text-sm text-[var(--muted)]">Aún no hay servicios activos.</p>}
      </div>
    </div>
  );
}

function ServiceCard({
  venueId,
  service,
  readOnly,
  index,
  total,
  onMove,
}: {
  venueId: string;
  service: ServiceView;
  readOnly: boolean;
  index: number;
  total: number;
  onMove: (dir: -1 | 1) => void;
}) {
  const router = useRouter();
  const form = useSettingsForm({
    name: service.name,
    durationMinutes: String(service.durationMinutes),
    slotIntervalMinutes: service.slotIntervalMinutes ? String(service.slotIntervalMinutes) : "",
    color: service.color ?? SERVICE_COLORS[0],
    isActive: service.isActive,
    days: toDays(service),
  });
  const [deleting, startDelete] = useTransition();
  const { values } = form;

  function setDay(dayOfWeek: number, patch: Partial<DayState>) {
    form.set(
      "days",
      values.days.map((d) => (d.dayOfWeek === dayOfWeek ? { ...d, ...patch } : d)),
    );
  }

  function copyToAll(source: DayState) {
    form.set(
      "days",
      values.days.map((d) => ({
        ...d,
        isActive: d.isActive || d.dayOfWeek === source.dayOfWeek,
        openTime: source.openTime,
        closeTime: source.closeTime,
        lastBookingTime: source.lastBookingTime,
      })),
    );
  }

  function validate(): string | null {
    if (!values.name.trim()) return "El servicio necesita un nombre";
    const duration = Number(values.durationMinutes);
    if (!Number.isInteger(duration) || duration < 15 || duration > 600) return "La duración debe estar entre 15 y 600 min";
    for (const d of values.days) {
      const p = scheduleDayProblem({ ...d, lastBookingTime: d.lastBookingTime || null });
      if (p) return `${DAY_LABELS[d.dayOfWeek]}: ${p}`;
    }
    return null;
  }

  function onSave() {
    form.save(async (v) => {
      const result = await updateServiceAction(
        venueId,
        service.id,
        {
          name: v.name,
          durationMinutes: Number(v.durationMinutes),
          slotIntervalMinutes: v.slotIntervalMinutes ? Number(v.slotIntervalMinutes) : null,
          color: v.color,
          isActive: v.isActive,
        },
        v.days.map((d) => ({ ...d, lastBookingTime: d.lastBookingTime || null })),
      );
      if (result.ok) router.refresh();
      return result;
    }, validate);
  }

  function onDelete() {
    if (!window.confirm(`¿Eliminar el servicio «${service.name}»? Si tiene reservas se archivará en lugar de borrarse.`)) return;
    startDelete(async () => {
      const result = await deleteServiceAction(venueId, service.id);
      if (!result.ok) window.alert(result.error);
      router.refresh();
    });
  }

  return (
    <SettingsSection
      title={values.name || "Servicio sin nombre"}
      description={
        <span className="flex items-center gap-2">
          <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: values.color }} />
          {values.isActive ? "Activo: se ofrece en el widget" : "Inactivo: no se ofrece"}
        </span>
      }
      actions={
        !readOnly && (
          <div className="flex gap-1">
            <Button type="button" size="sm" variant="ghost" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Subir servicio">
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => onMove(1)} disabled={index === total - 1} aria-label="Bajar servicio">
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onDelete} disabled={deleting} aria-label={`Eliminar ${service.name}`}>
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        )
      }
    >
      <fieldset disabled={readOnly} className="min-w-0 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Nombre">
            {(p) => <Input {...p} value={values.name} maxLength={40} onChange={(e) => form.set("name", e.target.value)} />}
          </Field>
          <Field label="Duración por defecto (min)" hint="Se puede ajustar por tamaño de grupo en Disponibilidad.">
            {(p) => (
              <Input
                {...p}
                type="number"
                min={15}
                max={600}
                step={5}
                value={values.durationMinutes}
                onChange={(e) => form.set("durationMinutes", e.target.value)}
              />
            )}
          </Field>
          <Field label="Intervalo entre horas">
            {(p) => (
              <select
                {...p}
                className={selectClass}
                value={values.slotIntervalMinutes}
                onChange={(e) => form.set("slotIntervalMinutes", e.target.value)}
              >
                <option value="">El del local</option>
                {[10, 15, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    Cada {m} min
                  </option>
                ))}
              </select>
            )}
          </Field>
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[var(--ink)]" id={`color-${service.id}`}>
              Color
            </span>
            <div role="radiogroup" aria-labelledby={`color-${service.id}`} className="flex flex-wrap gap-2 pt-1.5">
              {SERVICE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={values.color === c}
                  aria-label={`Color ${c}`}
                  onClick={() => form.set("color", c)}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] focus-visible:ring-offset-2",
                    values.color === c ? "border-[var(--ink)]" : "border-transparent",
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <Toggle
          label="Servicio activo"
          description="Desactívalo para dejar de ofrecerlo sin perder su configuración."
          checked={values.isActive}
          onChange={(v) => form.set("isActive", v)}
          disabled={readOnly}
        />

        <div>
          <p className="mb-2 text-sm font-medium text-[var(--ink)]">Franjas por día</p>
          <div className="relative overflow-x-auto rounded-xl border border-[var(--line)]">
            <table className="w-full min-w-[620px] text-sm">
              <thead className="bg-[var(--bg-2)] text-left text-xs text-[var(--muted)]">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Día</th>
                  <th scope="col" className="px-3 py-2 font-medium">Abierto</th>
                  <th scope="col" className="px-3 py-2 font-medium">Desde</th>
                  <th scope="col" className="px-3 py-2 font-medium">Hasta</th>
                  <th scope="col" className="px-3 py-2 font-medium">Última reserva</th>
                  <th scope="col" className="px-3 py-2"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {values.days.map((d) => {
                  const problem = scheduleDayProblem({ ...d, lastBookingTime: d.lastBookingTime || null });
                  const dayName = DAY_LABELS[d.dayOfWeek];
                  return (
                    <tr key={d.dayOfWeek} className={cn("border-t border-[var(--line)]", !d.isActive && "bg-zinc-50/60")}>
                      <th scope="row" className="px-3 py-2 text-left font-medium text-[var(--ink)]">
                        {dayName}
                        {problem && <span className="block text-xs font-normal text-red-600">{problem}</span>}
                      </th>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--teal-deep)]"
                          aria-label={`${dayName} abierto`}
                          checked={d.isActive}
                          onChange={(e) => setDay(d.dayOfWeek, { isActive: e.target.checked })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="time"
                          className="h-9 w-[7.5rem]"
                          aria-label={`${dayName}: apertura`}
                          value={d.openTime}
                          disabled={readOnly || !d.isActive}
                          onChange={(e) => setDay(d.dayOfWeek, { openTime: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="time"
                          className="h-9 w-[7.5rem]"
                          aria-label={`${dayName}: cierre`}
                          value={d.closeTime}
                          disabled={readOnly || !d.isActive}
                          onChange={(e) => setDay(d.dayOfWeek, { closeTime: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="time"
                          className="h-9 w-[7.5rem]"
                          aria-label={`${dayName}: última hora de reserva (opcional)`}
                          value={d.lastBookingTime}
                          placeholder="Auto"
                          disabled={readOnly || !d.isActive}
                          onChange={(e) => setDay(d.dayOfWeek, { lastBookingTime: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        {!readOnly && d.isActive && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => copyToAll(d)}
                            title="Copiar este horario a todos los días"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden />
                            <span className="sr-only sm:not-sr-only">Copiar a todos</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            «Última reserva» vacía = la última hora que permite terminar antes del cierre. Se admiten servicios que cruzan la medianoche (p. ej. 20:00–01:00).
          </p>
        </div>
      </fieldset>
      <SaveBar
        dirty={form.dirty}
        pending={form.pending}
        status={form.status}
        onSave={onSave}
        onReset={form.reset}
        readOnly={readOnly}
        label="Guardar servicio"
      />
    </SettingsSection>
  );
}

export function ServicesEditor({
  venueId,
  services,
  readOnly,
}: {
  venueId: string;
  services: ServiceView[];
  readOnly: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function addPreset(key: (typeof SERVICE_PRESETS)[number]["key"] | "custom") {
    setError("");
    const preset = SERVICE_PRESETS.find((p) => p.key === key);
    const base = preset ?? {
      name: `Servicio ${services.length + 1}`,
      openTime: "12:00",
      closeTime: "16:00",
      lastBookingTime: "",
      durationMinutes: 90,
      color: SERVICE_COLORS[services.length % SERVICE_COLORS.length],
    };
    startTransition(async () => {
      const result = await createServiceAction(
        venueId,
        { name: base.name, durationMinutes: base.durationMinutes, color: base.color, isActive: true },
        [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          isActive: dayOfWeek !== 1,
          openTime: base.openTime,
          closeTime: base.closeTime,
          lastBookingTime: base.lastBookingTime || null,
        })),
      );
      if (!result.ok) setError(result.error);
      router.refresh();
    });
  }

  function move(index: number, dir: -1 | 1) {
    const ids = services.map((s) => s.id);
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    startTransition(async () => {
      const result = await reorderServicesAction(venueId, ids);
      if (!result.ok) setError(result.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <SettingsSection
        title="Semana tipo"
        description="Vista rápida de cuándo se ofrece cada servicio. Las excepciones del calendario (cierres, festivos, eventos) mandan sobre este horario."
      >
        <WeekOverview services={services} />
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-4">
            <span className="text-sm text-[var(--muted)]">Añadir servicio:</span>
            {SERVICE_PRESETS.map((p) => (
              <Button key={p.key} type="button" size="sm" variant="outline" disabled={pending} onClick={() => addPreset(p.key)}>
                <Plus className="h-3.5 w-3.5" aria-hidden />
                {p.name}
              </Button>
            ))}
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => addPreset("custom")}>
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Personalizado
            </Button>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
      </SettingsSection>

      {services.map((service, index) => (
        <ServiceCard
          key={`${service.id}-${JSON.stringify(service)}`}
          venueId={venueId}
          service={service}
          readOnly={readOnly}
          index={index}
          total={services.length}
          onMove={(dir) => move(index, dir)}
        />
      ))}
    </div>
  );
}
