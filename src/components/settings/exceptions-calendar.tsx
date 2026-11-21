"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { formatInTimeZone } from "date-fns-tz";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createBlockAction,
  deleteBlockAction,
  deleteExceptionAction,
  loadCalendarAction,
  saveExceptionAction,
  type CalendarData,
} from "@/app/actions/settings";
import { EXCEPTION_LABELS, WEEK_ORDER, DAY_SHORT } from "@/domain/venue/schedules";
import { EXCEPTION_TYPES, type ExceptionType } from "@/domain/availability/rules";
import { Field, SettingsSection, Toggle, selectClass } from "./form-kit";
import { cn } from "@/lib/utils";

type ServiceLite = { id: string; name: string; color: string | null; activeDays: number[] };
type Exception = CalendarData["exceptions"][number];

const TYPE_STYLES: Record<ExceptionType, string> = {
  CLOSED: "bg-red-100 text-red-800 border-red-200",
  HOLIDAY: "bg-rose-100 text-rose-800 border-rose-200",
  SPECIAL_HOURS: "bg-sky-100 text-sky-800 border-sky-200",
  EVENT: "bg-violet-100 text-violet-800 border-violet-200",
};

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function ymd(y: number, m: number, d: number) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

type Draft = {
  id: string | null;
  type: ExceptionType;
  serviceId: string;
  reason: string;
  openTime: string;
  closeTime: string;
  lastBookingTime: string;
  closesOnline: boolean;
};

const EMPTY_DRAFT: Draft = {
  id: null,
  type: "CLOSED",
  serviceId: "",
  reason: "",
  openTime: "",
  closeTime: "",
  lastBookingTime: "",
  closesOnline: false,
};

export function ExceptionsCalendar({
  venueId,
  timezone,
  services,
  readOnly,
  today,
}: {
  venueId: string;
  timezone: string;
  services: ServiceLite[];
  readOnly: boolean;
  today: string;
}) {
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [month, setMonth] = useState(Number(today.slice(5, 7)) - 1);
  const [data, setData] = useState<CalendarData>({ exceptions: [], blocks: [] });
  const [loadedRange, setLoadedRange] = useState("");
  const [selected, setSelected] = useState<string>(today);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [block, setBlock] = useState<{ startTime: string; endTime: string; serviceId: string; reason: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const from = ymd(year, month, 1);
  const to = ymd(year, month, daysInMonth);

  const range = `${from}:${to}`;
  const loading = loadedRange !== range;

  async function reload() {
    const result = await loadCalendarAction(venueId, from, to);
    setData(result);
    setLoadedRange(`${from}:${to}`);
  }

  useEffect(() => {
    let cancelled = false;
    loadCalendarAction(venueId, from, to).then((result) => {
      if (cancelled) return;
      setData(result);
      setLoadedRange(`${from}:${to}`);
    });
    return () => {
      cancelled = true;
    };
  }, [venueId, from, to]);

  const byDay = useMemo(() => {
    const map = new Map<string, { exceptions: Exception[]; blocks: CalendarData["blocks"] }>();
    const get = (d: string) => {
      if (!map.has(d)) map.set(d, { exceptions: [], blocks: [] });
      return map.get(d)!;
    };
    for (const e of data.exceptions) get(e.date).exceptions.push(e);
    for (const b of data.blocks) get(formatInTimeZone(b.startTime, timezone, "yyyy-MM-dd")).blocks.push(b);
    return map;
  }, [data, timezone]);

  // Primera columna = lunes.
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const leading = (firstWeekday + 6) % 7;
  const cells: Array<string | null> = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => ymd(year, month, i + 1)),
  ];

  function shiftMonth(delta: number) {
    const d = new Date(Date.UTC(year, month + delta, 1));
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth());
  }

  const serviceName = (id: string | null) => (id ? services.find((s) => s.id === id)?.name ?? "Servicio" : "Todo el día");
  const weekdayOpen = (date: string) => {
    const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
    return services.some((s) => s.activeDays.includes(dow));
  };

  function saveDraft() {
    if (!draft) return;
    setError("");
    startTransition(async () => {
      const result = await saveExceptionAction(venueId, draft.id, {
        date: selected,
        type: draft.type,
        serviceId: draft.serviceId || null,
        reason: draft.reason || null,
        openTime: draft.openTime || null,
        closeTime: draft.closeTime || null,
        lastBookingTime: draft.lastBookingTime || null,
        closesOnline: draft.type === "EVENT" ? draft.closesOnline : false,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDraft(null);
      await reload();
    });
  }

  function removeException(id: string) {
    if (!window.confirm("¿Eliminar esta excepción?")) return;
    startTransition(async () => {
      const result = await deleteExceptionAction(venueId, id);
      if (!result.ok) setError(result.error);
      await reload();
    });
  }

  function saveBlock() {
    if (!block) return;
    setError("");
    startTransition(async () => {
      const result = await createBlockAction(venueId, { date: selected, ...block, serviceId: block.serviceId || null });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setBlock(null);
      await reload();
    });
  }

  function removeBlock(id: string) {
    if (!window.confirm("¿Quitar este bloqueo?")) return;
    startTransition(async () => {
      const result = await deleteBlockAction(venueId, id);
      if (!result.ok) setError(result.error);
      await reload();
    });
  }

  const selectedEntries = byDay.get(selected) ?? { exceptions: [], blocks: [] };
  const selectedLabel = new Date(`${selected}T12:00:00Z`).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  const needsHours = draft && (draft.type === "SPECIAL_HOURS" || draft.type === "EVENT");

  return (
    <SettingsSection
      title="Calendario de excepciones"
      description="Cierres, festivos, horarios especiales y eventos. Cambian el horario semanal solo para ese día. Los bloqueos de franja impiden reservar en un tramo concreto."
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <Button type="button" variant="ghost" size="sm" onClick={() => shiftMonth(-1)} aria-label="Mes anterior">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <p className="font-display flex items-center gap-2 text-sm font-semibold capitalize text-[var(--ink)]" aria-live="polite">
              {MONTHS[month]} {year}
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--muted)]" aria-label="Cargando" />}
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={() => shiftMonth(1)} aria-label="Mes siguiente">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div role="grid" aria-label={`Calendario de ${MONTHS[month]} ${year}`} className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1">
            {WEEK_ORDER.map((d) => (
              <div key={d} role="columnheader" className="pb-1 text-center text-xs font-medium text-[var(--muted)]">
                {DAY_SHORT[d]}
              </div>
            ))}
            {cells.map((date, i) => {
              if (!date) return <div key={`empty-${i}`} aria-hidden />;
              const entries = byDay.get(date);
              const isSelected = date === selected;
              const open = weekdayOpen(date);
              const count = (entries?.exceptions.length ?? 0) + (entries?.blocks.length ?? 0);
              return (
                <button
                  key={date}
                  type="button"
                  role="gridcell"
                  aria-selected={isSelected}
                  aria-label={`${date}${count ? `, ${count} excepciones` : ""}${open ? "" : ", cerrado según horario semanal"}`}
                  onClick={() => {
                    setSelected(date);
                    setDraft(null);
                    setBlock(null);
                  }}
                  className={cn(
                    "flex min-h-[4.5rem] min-w-0 flex-col items-stretch gap-0.5 rounded-lg border p-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                    isSelected ? "border-[var(--ink)] bg-[var(--bg-2)]" : "border-[var(--line)] hover:border-[var(--line-strong)]",
                    !open && "bg-zinc-50 text-[var(--muted-2)]",
                  )}
                >
                  <span className={cn("text-xs font-semibold", date === today && "text-[var(--teal-deep)] underline")}>
                    {Number(date.slice(8))}
                  </span>
                  {entries?.exceptions.slice(0, 2).map((e) => (
                    <span
                      key={e.id}
                      className={cn("truncate rounded border px-1 text-[0.6rem] font-medium leading-4", TYPE_STYLES[e.type as ExceptionType])}
                    >
                      {e.reason || EXCEPTION_LABELS[e.type as ExceptionType]}
                    </span>
                  ))}
                  {(entries?.blocks.length ?? 0) > 0 && (
                    <span className="truncate rounded border border-amber-200 bg-amber-50 px-1 text-[0.6rem] font-medium leading-4 text-amber-800">
                      {entries!.blocks.length} bloqueo{entries!.blocks.length > 1 ? "s" : ""}
                    </span>
                  )}
                  {(entries?.exceptions.length ?? 0) > 2 && (
                    <span className="text-[0.6rem] text-[var(--muted)]">+{entries!.exceptions.length - 2}</span>
                  )}
                </button>
              );
            })}
          </div>
          <ul className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Leyenda">
            {EXCEPTION_TYPES.map((t) => (
              <li key={t} className={cn("rounded border px-2 py-0.5", TYPE_STYLES[t])}>
                {EXCEPTION_LABELS[t]}
              </li>
            ))}
            <li className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800">Bloqueo de franja</li>
            <li className="rounded border border-[var(--line)] bg-zinc-50 px-2 py-0.5 text-[var(--muted)]">Cerrado según horario</li>
          </ul>
        </div>

        <div className="space-y-4 rounded-xl border border-[var(--line)] p-4">
          <p className="font-display text-sm font-semibold text-[var(--ink)] first-letter:uppercase">{selectedLabel}</p>
          {selectedEntries.exceptions.length === 0 && selectedEntries.blocks.length === 0 && (
            <p className="text-sm text-[var(--muted)]">
              Sin excepciones: se aplica el horario semanal{weekdayOpen(selected) ? "." : " (cerrado ese día)."}
            </p>
          )}
          <ul className="space-y-2">
            {selectedEntries.exceptions.map((e) => (
              <li key={e.id} className={cn("rounded-lg border px-3 py-2 text-sm", TYPE_STYLES[e.type as ExceptionType])}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {EXCEPTION_LABELS[e.type as ExceptionType]} · {serviceName(e.serviceId)}
                    </p>
                    {e.reason && <p className="truncate">{e.reason}</p>}
                    {e.openTime && (
                      <p className="text-xs">
                        {e.openTime}–{e.closeTime}
                        {e.lastBookingTime ? ` · última reserva ${e.lastBookingTime}` : ""}
                      </p>
                    )}
                    {e.closesOnline && <p className="text-xs">Sin reservas online</p>}
                  </div>
                  {!readOnly && (
                    <div className="flex shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label="Editar excepción"
                        onClick={() =>
                          setDraft({
                            id: e.id,
                            type: e.type as ExceptionType,
                            serviceId: e.serviceId ?? "",
                            reason: e.reason ?? "",
                            openTime: e.openTime ?? "",
                            closeTime: e.closeTime ?? "",
                            lastBookingTime: e.lastBookingTime ?? "",
                            closesOnline: e.closesOnline,
                          })
                        }
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" size="sm" variant="ghost" aria-label="Eliminar excepción" onClick={() => removeException(e.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
            {selectedEntries.blocks.map((b) => (
              <li key={b.id} className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <div>
                  <p className="font-semibold">
                    Bloqueo {formatInTimeZone(b.startTime, timezone, "HH:mm")}–{formatInTimeZone(b.endTime, timezone, "HH:mm")}
                  </p>
                  <p className="text-xs">
                    {serviceName(b.serviceId)}
                    {b.reason ? ` · ${b.reason}` : ""}
                  </p>
                </div>
                {!readOnly && (
                  <Button type="button" size="sm" variant="ghost" aria-label="Quitar bloqueo" onClick={() => removeBlock(b.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </li>
            ))}
          </ul>

          {!readOnly && !draft && !block && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setDraft({ ...EMPTY_DRAFT })}>
                <Plus className="h-3.5 w-3.5" aria-hidden /> Excepción
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setBlock({ startTime: "21:00", endTime: "22:00", serviceId: "", reason: "" })}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden /> Bloquear franja
              </Button>
            </div>
          )}

          {draft && (
            <div className="space-y-3 border-t border-[var(--line)] pt-3">
              <p className="text-sm font-semibold text-[var(--ink)]">{draft.id ? "Editar excepción" : "Nueva excepción"}</p>
              <Field label="Tipo">
                {(p) => (
                  <select
                    {...p}
                    className={selectClass}
                    value={draft.type}
                    onChange={(e) => setDraft({ ...draft, type: e.target.value as ExceptionType })}
                  >
                    {EXCEPTION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {EXCEPTION_LABELS[t]}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Afecta a">
                {(p) => (
                  <select {...p} className={selectClass} value={draft.serviceId} onChange={(e) => setDraft({ ...draft, serviceId: e.target.value })}>
                    <option value="">Todos los servicios</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Motivo" hint="Lo verá el equipo (p. ej. «Navidad», «Boda privada»).">
                {(p) => <Input {...p} value={draft.reason} maxLength={120} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} />}
              </Field>
              {needsHours && (
                <div className="grid grid-cols-3 gap-2">
                  <Field label="Desde">
                    {(p) => <Input {...p} type="time" value={draft.openTime} onChange={(e) => setDraft({ ...draft, openTime: e.target.value })} />}
                  </Field>
                  <Field label="Hasta">
                    {(p) => <Input {...p} type="time" value={draft.closeTime} onChange={(e) => setDraft({ ...draft, closeTime: e.target.value })} />}
                  </Field>
                  <Field label="Últ. reserva">
                    {(p) => (
                      <Input {...p} type="time" value={draft.lastBookingTime} onChange={(e) => setDraft({ ...draft, lastBookingTime: e.target.value })} />
                    )}
                  </Field>
                </div>
              )}
              {draft.type === "EVENT" && (
                <>
                  <p className="text-xs text-[var(--muted)]">Sin horario el evento mantiene el horario semanal.</p>
                  <Toggle
                    label="Cerrar reservas online"
                    description="Solo el equipo podrá reservar ese día (evento privado, grupo cerrado)."
                    checked={draft.closesOnline}
                    onChange={(v) => setDraft({ ...draft, closesOnline: v })}
                  />
                </>
              )}
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={saveDraft} disabled={pending}>
                  {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                  Guardar
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}

          {block && (
            <div className="space-y-3 border-t border-[var(--line)] pt-3">
              <p className="text-sm font-semibold text-[var(--ink)]">Bloquear una franja</p>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Desde">
                  {(p) => <Input {...p} type="time" value={block.startTime} onChange={(e) => setBlock({ ...block, startTime: e.target.value })} />}
                </Field>
                <Field label="Hasta">
                  {(p) => <Input {...p} type="time" value={block.endTime} onChange={(e) => setBlock({ ...block, endTime: e.target.value })} />}
                </Field>
              </div>
              <Field label="Servicio">
                {(p) => (
                  <select {...p} className={selectClass} value={block.serviceId} onChange={(e) => setBlock({ ...block, serviceId: e.target.value })}>
                    <option value="">Todos</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Motivo">
                {(p) => <Input {...p} value={block.reason} maxLength={120} onChange={(e) => setBlock({ ...block, reason: e.target.value })} />}
              </Field>
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={saveBlock} disabled={pending}>
                  Bloquear
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setBlock(null)}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {error}
            </p>
          )}
        </div>
      </div>
    </SettingsSection>
  );
}
