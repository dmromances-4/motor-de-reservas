"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRightLeft,
  Ban,
  Clock,
  Footprints,
  Lock,
  Maximize2,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  Sparkles,
  Unlock,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusLegend, StatusPill, statusColors } from "@/components/dashboard/status-legend";
import {
  assignTablesAction,
  changeReservationStatusAction,
  seatWalkInAction,
  setTableBlockedAction,
  suggestTablesAction,
} from "@/app/actions/floor-plan";
import type { TableSuggestion } from "@/domain/agent/table-optimizer";
import type {
  LiveFloor,
  LiveReservation,
  LiveTable,
} from "@/domain/floor-plan/floor-plan-service";
import { clampZoom, ZOOM_MAX, ZOOM_MIN } from "@/domain/floor-plan/layout";
import { formatDuration } from "@/domain/floor-plan/live-state";
import {
  STATUS_ACTION_LABELS,
  allowedTransitions,
  isActiveStatus,
  type ReservationStatusValue,
} from "@/domain/reservations/status";
import { cn } from "@/lib/utils";
import { BLOCKED_PATTERN, FloorElementShape, ScaledCanvas, TableShape, computeFit } from "./floor-shapes";

const POLL_MS = 10_000;

type Selection = { kind: "table"; id: string } | { kind: "reservation"; id: string } | null;
type Mode =
  | null
  | { kind: "assign"; reservationId: string; picked: string[] }
  | { kind: "walkin"; picked: string[] };

const SOURCE_LABELS: Record<string, string> = {
  WIDGET: "Web",
  PHONE: "Teléfono",
  WALK_IN: "Walk-in",
  MARKETPLACE: "Marketplace",
  AGENT: "Agente IA",
  API: "API",
};

/** Acciones de estado más habituales primero. */
const ACTION_ORDER: ReservationStatusValue[] = [
  "SEATED",
  "RELEASED",
  "ARRIVED",
  "CONFIRMED",
  "LATE",
  "NO_SHOW",
  "COMPLETED",
  "PENDING",
  "CANCELLED",
];

function surfaceFor(table: LiveTable, current?: LiveReservation) {
  if (table.state === "BLOCKED") {
    return { className: "border-zinc-400 bg-zinc-100", style: { backgroundImage: BLOCKED_PATTERN } };
  }
  if (table.state === "FREE" || !current) {
    return { className: "border-emerald-500 bg-white", style: undefined };
  }
  return { className: statusColors(current.displayStatus).card, style: undefined };
}

function shortName(name: string) {
  const [first, second] = name.split(" ");
  return second ? `${first} ${second[0]}.` : first;
}

export function LiveFloorMap({
  venueId,
  venueSlug,
  initial,
  canEdit = false,
  showLegend = true,
  startInWalkIn = false,
}: {
  venueId: string;
  venueSlug: string;
  initial: LiveFloor;
  canEdit?: boolean;
  showLegend?: boolean;
  /** Abre directamente el modo walk-in (acceso rápido desde el Resumen). */
  startInWalkIn?: boolean;
}) {
  const [data, setData] = useState<LiveFloor>(initial);
  const [serviceParam, setServiceParam] = useState<string>(initial.serviceId ?? "all");
  const [zoneId, setZoneId] = useState<string>(initial.zones[0]?.id ?? "");
  const [selection, setSelection] = useState<Selection>(null);
  const [mode, setMode] = useState<Mode>(startInWalkIn ? { kind: "walkin", picked: [] } : null);
  const [suggestions, setSuggestions] = useState<TableSuggestion[] | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [offline, setOffline] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [autoFit, setAutoFit] = useState(true);

  const viewportRef = useRef<HTMLDivElement>(null);
  const lastJson = useRef<string>("");
  const busyRef = useRef(false);
  const serviceRef = useRef(serviceParam);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const zone = data.zones.find((z) => z.id === zoneId) ?? data.zones[0];
  const reservationsById = useMemo(
    () => new Map(data.reservations.map((r) => [r.id, r])),
    [data.reservations],
  );
  const tablesById = useMemo(
    () => new Map(data.zones.flatMap((z) => z.tables.map((t) => [t.id, t] as const))),
    [data.zones],
  );

  // ── Datos en vivo ─────────────────────────────────────────────────────────

  const refresh = useCallback(
    async (opts: { service?: string; force?: boolean } = {}) => {
      if (busyRef.current && !opts.force) return;
      const service = opts.service ?? serviceRef.current;
      try {
        const res = await fetch(
          `/api/venues/${encodeURIComponent(venueSlug)}/floor-plan/live?service=${encodeURIComponent(service)}`,
          { cache: "no-store" },
        );
        if (!res.ok) throw new Error(String(res.status));
        const text = await res.text();
        setOffline(false);
        // Sin cambios (salvo la hora de generación): no re-renderizar.
        const comparable = text.replace(/"generatedAt":"[^"]*",/, "");
        if (comparable === lastJson.current && !opts.force) return;
        lastJson.current = comparable;
        setData(JSON.parse(text) as LiveFloor);
      } catch {
        setOffline(true);
      }
    },
    [venueSlug],
  );

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // Ajuste automático al ancho (tablet en vertical/horizontal).
  const layoutWidth = zone?.layoutWidth;
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !layoutWidth || !autoFit) return;
    const observer = new ResizeObserver(() => setZoom(computeFit(el, layoutWidth, 1.3)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [layoutWidth, autoFit]);

  function notify(tone: "ok" | "error", text: string) {
    setToast({ tone, text });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), tone === "ok" ? 3500 : 7000);
  }

  async function run<T extends { ok: boolean }>(
    action: () => Promise<T>,
    success: string | ((result: T) => string),
  ): Promise<T | null> {
    setBusy(true);
    busyRef.current = true;
    try {
      const result = await action();
      if (result.ok) {
        notify("ok", typeof success === "string" ? success : success(result));
        await refresh({ force: true });
      } else {
        notify("error", (result as unknown as { error: string }).error);
      }
      return result;
    } catch {
      notify("error", "Sin conexión con el servidor. Inténtalo de nuevo.");
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function changeService(value: string) {
    setServiceParam(value);
    serviceRef.current = value;
    void refresh({ service: value, force: true });
  }

  // ── Modos ─────────────────────────────────────────────────────────────────

  async function loadSuggestions(input: { reservationId: string } | { partySize: number }) {
    setSuggesting(true);
    setSuggestions(null);
    const result = await suggestTablesAction(venueId, input);
    setSuggesting(false);
    setSuggestions(result.ok ? result.data : []);
  }

  function startAssign(reservation: LiveReservation) {
    setMode({ kind: "assign", reservationId: reservation.id, picked: [] });
    setSelection({ kind: "reservation", id: reservation.id });
    void loadSuggestions({ reservationId: reservation.id });
  }

  function startWalkIn(tableId?: string) {
    setMode({ kind: "walkin", picked: tableId ? [tableId] : [] });
    setSuggestions(null);
    if (tableId) setSelection({ kind: "table", id: tableId });
  }

  function cancelMode() {
    setMode(null);
    setSuggestions(null);
  }

  function togglePick(tableId: string) {
    setMode((m) =>
      m
        ? {
            ...m,
            picked: m.picked.includes(tableId)
              ? m.picked.filter((id) => id !== tableId)
              : [...m.picked, tableId],
          }
        : m,
    );
  }

  async function assign(reservationId: string, tableIds: string[]) {
    const reservation = reservationsById.get(reservationId);
    const names = tableIds.map((id) => tablesById.get(id)?.name ?? "?").join(" + ");
    const result = await run(
      () => assignTablesAction(venueId, reservationId, tableIds),
      reservation?.tableIds.length
        ? `${reservation.guestName} pasa a ${names}`
        : `${reservation?.guestName ?? "Reserva"} asignada a ${names}`,
    );
    if (result?.ok) {
      setMode(null);
      setSuggestions(null);
      setSelection({ kind: "reservation", id: reservationId });
    }
  }

  function onTableTap(table: LiveTable) {
    if (busy) return;
    if (mode) {
      if (table.state === "BLOCKED") {
        notify("error", `La mesa ${table.name} está bloqueada.`);
        return;
      }
      togglePick(table.id);
      return;
    }
    setSelection({ kind: "table", id: table.id });
  }

  function focusReservation(r: LiveReservation) {
    setSelection({ kind: "reservation", id: r.id });
    const first = r.tableIds.map((id) => tablesById.get(id)).find(Boolean);
    if (first && first.zoneId !== zone?.id) setZoneId(first.zoneId);
  }

  // ── Derivados ─────────────────────────────────────────────────────────────

  const selectedReservation =
    selection?.kind === "reservation" ? reservationsById.get(selection.id) : undefined;
  const selectedTable = selection?.kind === "table" ? tablesById.get(selection.id) : undefined;
  const highlightIds = new Set(
    mode ? mode.picked : selectedReservation ? selectedReservation.tableIds : [],
  );
  const suggestedIds = new Set(mode && suggestions ? suggestions[0]?.tableIds ?? [] : []);
  const pickedCapacity = mode
    ? mode.picked.reduce((s, id) => s + (tablesById.get(id)?.maxCapacity ?? 0), 0)
    : 0;

  const queue = useMemo(() => {
    const active = data.reservations.filter((r) => isActiveStatus(r.status));
    return {
      unassigned: active.filter((r) => r.tableIds.length === 0),
      upcoming: active.filter(
        (r) => r.tableIds.length > 0 && r.status !== "SEATED" && r.status !== "ARRIVED",
      ),
      inHouse: active.filter((r) => r.status === "SEATED" || r.status === "ARRIVED"),
    };
  }, [data.reservations]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of data.reservations) c[r.displayStatus] = (c[r.displayStatus] ?? 0) + 1;
    return c;
  }, [data.reservations]);

  // ── Render ────────────────────────────────────────────────────────────────

  if (data.zones.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--line-strong)] bg-[var(--surface)] p-10 text-center">
        <p className="font-display text-lg font-semibold text-[var(--ink)]">Todavía no hay plano de sala</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted)]">
          {canEdit
            ? "Dibuja tus zonas y mesas en el editor para ver aquí el estado de cada mesa durante el servicio."
            : "Pide a un encargado o al propietario que dibuje el plano del local."}
        </p>
        {canEdit && (
          <Button asChild className="mt-5">
            <Link href="/dashboard/floor-plan?modo=editor">Abrir el editor</Link>
          </Button>
        )}
      </div>
    );
  }

  const selectedService = data.serviceId ?? "all";
  const stats = data.stats;

  return (
    <div className="space-y-4">
      {/* Turno, resumen y acciones */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Turno">
          {[...data.services.map((s) => ({ id: s.id, name: s.name })), { id: "all", name: "Todo el día" }].map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={selectedService === s.id}
              onClick={() => changeService(s.id)}
              className={cn(
                "h-10 rounded-full border px-4 text-sm font-semibold transition-colors",
                selectedService === s.id
                  ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                  : "border-[var(--line-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--teal)]",
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn("flex items-center gap-1.5 text-xs", offline ? "text-red-700" : "text-[var(--muted)]")}
            role="status"
            title="El plano se actualiza solo cada 10 segundos"
          >
            <span className={cn("h-2 w-2 rounded-full", offline ? "bg-red-500" : "animate-pulse bg-emerald-500")} />
            {offline ? "Sin conexión · reintentando" : `En vivo · ${data.nowLabel}`}
          </span>
          <Button size="sm" variant="ghost" aria-label="Actualizar ahora" onClick={() => void refresh({ force: true })}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button size="sm" onClick={() => startWalkIn()} disabled={busy}>
            <Footprints className="h-4 w-4" /> Walk-in
          </Button>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Libres" value={stats.free} tone="emerald" />
        <Stat label="Reservadas" value={stats.reserved} tone="sky" />
        <Stat label="Ocupadas" value={stats.occupied} tone="ink" />
        <Stat label="Bloqueadas" value={stats.blocked} tone="zinc" />
        <Stat label="En sala" value={`${stats.seatedCovers} pax`} tone="teal" />
      </dl>

      {data.capacityMode !== "tables" && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          El local está en modo de aforo simple: las reservas online no se asignan solas a mesa. Puedes
          asignarlas aquí a mano o cambiar a modo mesas en Ajustes.
        </p>
      )}

      {/* Zonas */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Zonas">
        {data.zones.map((z) => (
          <button
            key={z.id}
            type="button"
            role="tab"
            aria-selected={z.id === zone.id}
            onClick={() => setZoneId(z.id)}
            className={cn(
              "h-10 rounded-full border px-4 text-sm font-semibold transition-colors",
              z.id === zone.id
                ? "border-[var(--teal-deep)] bg-[var(--teal-soft)] text-[var(--teal-deep)]"
                : "border-[var(--line-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--teal)]",
            )}
          >
            {z.name}
            <span className="ml-2 text-xs font-medium opacity-70">
              {z.stats.free}/{z.stats.tables} libres
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Plano */}
        <div className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-3">
          {mode && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--indigo-soft)] px-3 py-2 text-sm text-[var(--indigo-deep)]" role="status">
              <span className="font-medium">
                {mode.kind === "assign" ? "Toca las mesas para la reserva" : "Toca las mesas para el walk-in"}
                {mode.picked.length > 0 && ` · ${mode.picked.length} elegida${mode.picked.length > 1 ? "s" : ""} (${pickedCapacity} plazas)`}
              </span>
              <Button size="sm" variant="ghost" onClick={cancelMode}>
                <X className="h-4 w-4" /> Cancelar
              </Button>
            </div>
          )}
          <div className="mb-2 flex items-center justify-end gap-1">
            <IconButton label="Alejar" disabled={zoom <= ZOOM_MIN} onClick={() => { setAutoFit(false); setZoom((z) => clampZoom(z - 0.1)); }}>
              <Minus className="h-4 w-4" />
            </IconButton>
            <span className="w-11 text-center text-xs font-semibold tabular-nums text-[var(--text)]">{Math.round(zoom * 100)}%</span>
            <IconButton label="Acercar" disabled={zoom >= ZOOM_MAX} onClick={() => { setAutoFit(false); setZoom((z) => clampZoom(z + 0.1)); }}>
              <Plus className="h-4 w-4" />
            </IconButton>
            <IconButton
              label="Ajustar al ancho"
              pressed={autoFit}
              onClick={() => {
                setAutoFit(true);
                setZoom(computeFit(viewportRef.current, zone.layoutWidth, 1.3));
              }}
            >
              <Maximize2 className="h-4 w-4" />
            </IconButton>
          </div>
          <div ref={viewportRef} className="max-h-[72vh] overflow-auto rounded-xl">
            <ScaledCanvas
              layoutWidth={zone.layoutWidth}
              layoutHeight={zone.layoutHeight}
              zoom={zoom}
              backgroundUrl={zone.backgroundUrl}
              label={`Plano en vivo de ${zone.name}`}
            >
              {zone.elements.map((el) => (
                <FloorElementShape key={el.id} element={el} aria-hidden className="pointer-events-none" />
              ))}
              {zone.tables.map((t) => {
                const current = t.currentId ? reservationsById.get(t.currentId) : undefined;
                const next = t.nextId ? reservationsById.get(t.nextId) : undefined;
                const surface = surfaceFor(t, current);
                const selected = selection?.kind === "table" && selection.id === t.id;
                const picked = highlightIds.has(t.id);
                const suggested = suggestedIds.has(t.id) && !picked;
                const small = Math.min(t.width, t.height) < 56 || t.shape === "bar";
                const label = [
                  `Mesa ${t.name}`,
                  t.state === "FREE" ? "libre" : t.state === "BLOCKED" ? "bloqueada" : t.state === "OCCUPIED" ? "ocupada" : "reservada",
                  current ? `${current.guestName}, ${current.partySize} personas, ${current.timeLabel}` : null,
                ]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <TableShape
                    key={t.id}
                    table={t}
                    role="button"
                    tabIndex={0}
                    aria-label={label}
                    aria-pressed={selected || picked}
                    onClick={() => onTableTap(t)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onTableTap(t);
                      }
                    }}
                    className={cn(
                      "cursor-pointer select-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                      busy && "cursor-wait",
                    )}
                    surfaceClassName={cn(
                      surface.className,
                      t.overtime && "border-red-500",
                      selected && "ring-4 ring-[var(--ink)]/25",
                      picked && "ring-4 ring-[var(--indigo)]",
                      suggested && "ring-4 ring-[var(--teal)] ring-offset-2",
                    )}
                    surfaceStyle={surface.style}
                    chairClassName={current?.status === "SEATED" ? "bg-[var(--ink-soft)]/40" : undefined}
                  >
                    <span className="text-[13px] font-bold text-[var(--ink)]">{t.name}</span>
                    {!small && current && (
                      <span className="max-w-full truncate text-[10px] font-semibold text-[var(--ink-soft)]">
                        {shortName(current.guestName)} · {current.partySize}
                      </span>
                    )}
                    {!small && t.state === "OCCUPIED" && t.seatedMinutes !== null && (
                      <span className={cn("text-[10px] font-semibold tabular-nums", t.overtime ? "text-red-700" : "text-[var(--muted)]")}>
                        {formatDuration(t.seatedMinutes)}
                      </span>
                    )}
                    {!small && t.state === "RESERVED" && current && (
                      <span className="text-[10px] font-medium tabular-nums text-[var(--muted)]">{current.timeLabel}</span>
                    )}
                    {!small && t.state === "FREE" && next && (
                      <span className="text-[10px] font-medium tabular-nums text-[var(--muted)]">→ {next.timeLabel}</span>
                    )}
                    {suggested && (
                      <span className="absolute -right-1 -top-1 rounded-full bg-[var(--teal)] p-0.5 text-[var(--ink)]">
                        <Sparkles className="h-3 w-3" aria-hidden />
                      </span>
                    )}
                  </TableShape>
                );
              })}
            </ScaledCanvas>
          </div>
          {showLegend && (
            <div className="mt-3 space-y-1.5 px-1">
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                <li className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm border-2 border-emerald-500 bg-white" /> Libre
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm border-2 border-zinc-400 bg-zinc-100" style={{ backgroundImage: BLOCKED_PATTERN }} /> Bloqueada
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm border-2 border-red-500 bg-white" /> Pasada de tiempo
                </li>
                <li className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-[var(--teal-deep)]" /> Sugerida
                </li>
              </ul>
              <StatusLegend counts={counts} />
            </div>
          )}
        </div>

        {/* Panel lateral (abajo en tablet vertical) */}
        <aside className="min-w-0 space-y-3" aria-label="Detalle" aria-busy={busy}>
          {toast && (
            <div
              role={toast.tone === "error" ? "alert" : "status"}
              className={cn(
                "flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm",
                toast.tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800",
              )}
            >
              {toast.tone === "error" && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
              <span className="flex-1">{toast.text}</span>
              <button type="button" aria-label="Cerrar aviso" onClick={() => setToast(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {mode?.kind === "assign" ? (
            <AssignPanel
              reservation={reservationsById.get(mode.reservationId)}
              picked={mode.picked}
              pickedCapacity={pickedCapacity}
              tablesById={tablesById}
              suggestions={suggestions}
              suggesting={suggesting}
              busy={busy}
              onAssign={(ids) => void assign(mode.reservationId, ids)}
              onCancel={cancelMode}
            />
          ) : mode?.kind === "walkin" ? (
            <WalkInPanel
              key="walkin"
              picked={mode.picked}
              pickedCapacity={pickedCapacity}
              tablesById={tablesById}
              suggestions={suggestions}
              suggesting={suggesting}
              busy={busy}
              onSuggest={(partySize) => void loadSuggestions({ partySize })}
              onPick={(ids) => setMode({ kind: "walkin", picked: ids })}
              onCancel={cancelMode}
              onSeat={async (input) => {
                const result = await run(
                  () => seatWalkInAction(venueId, input),
                  (r) =>
                    r.ok && "data" in r && r.data.shortened
                      ? `Walk-in sentado. Ojo: la mesa tiene otra reserva, estancia de ${formatDuration(r.data.durationMinutes)}.`
                      : "Walk-in sentado",
                );
                if (result?.ok) {
                  setMode(null);
                  setSuggestions(null);
                  setSelection(input.tableIds[0] ? { kind: "table", id: input.tableIds[0] } : null);
                }
              }}
            />
          ) : selectedTable ? (
            <TablePanel
              table={selectedTable}
              current={selectedTable.currentId ? reservationsById.get(selectedTable.currentId) : undefined}
              next={selectedTable.nextId ? reservationsById.get(selectedTable.nextId) : undefined}
              unassigned={queue.unassigned}
              busy={busy}
              onClose={() => setSelection(null)}
              onWalkIn={() => startWalkIn(selectedTable.id)}
              onAssignReservation={(r) => void assign(r.id, [selectedTable.id])}
              onReassign={startAssign}
              onStatus={(r, status) =>
                void run(() => changeReservationStatusAction(venueId, r.id, status), `${r.guestName}: ${STATUS_ACTION_LABELS[status].toLowerCase()}`)
              }
              onBlock={(blocked) =>
                void run(
                  () => setTableBlockedAction(venueId, selectedTable.id, blocked),
                  blocked ? `Mesa ${selectedTable.name} bloqueada` : `Mesa ${selectedTable.name} desbloqueada`,
                )
              }
            />
          ) : selectedReservation ? (
            <Panel
              title={selectedReservation.guestName}
              onClose={() => setSelection(null)}
            >
              <ReservationCard
                reservation={selectedReservation}
                busy={busy}
                onReassign={() => startAssign(selectedReservation)}
                onStatus={(status) =>
                  void run(
                    () => changeReservationStatusAction(venueId, selectedReservation.id, status),
                    `${selectedReservation.guestName}: ${STATUS_ACTION_LABELS[status].toLowerCase()}`,
                  )
                }
              />
            </Panel>
          ) : (
            <QueuePanel queue={queue} onSelect={focusReservation} onAssign={startAssign} />
          )}
        </aside>
      </div>
    </div>
  );
}

// ── Piezas ──────────────────────────────────────────────────────────────────

function Stat({ label, value, tone }: { label: string; value: number | string; tone: "emerald" | "sky" | "ink" | "zinc" | "teal" }) {
  const dot = {
    emerald: "bg-emerald-500",
    sky: "bg-sky-500",
    ink: "bg-emerald-700",
    zinc: "bg-zinc-400",
    teal: "bg-[var(--teal)]",
  }[tone];
  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2">
      <dt className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
        <span className={cn("h-2 w-2 shrink-0 rounded-full", dot)} />
        {label}
      </dt>
      <dd className="font-display text-xl font-bold tabular-nums text-[var(--ink)]">{value}</dd>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text)] hover:bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] disabled:opacity-40",
        pressed && "bg-[var(--surface)] text-[var(--teal-deep)]",
      )}
    >
      {children}
    </button>
  );
}

function Panel({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  onClose?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{title}</h3>
          {subtitle && <div className="text-xs text-[var(--muted)]">{subtitle}</div>}
        </div>
        {onClose && (
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--bg-2)]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function ReservationCard({
  reservation: r,
  busy,
  onStatus,
  onReassign,
}: {
  reservation: LiveReservation;
  busy: boolean;
  onStatus: (status: ReservationStatusValue) => void;
  onReassign: () => void;
}) {
  const transitions = [...allowedTransitions(r.status)].sort(
    (a, b) => ACTION_ORDER.indexOf(a) - ACTION_ORDER.indexOf(b),
  );
  const active = isActiveStatus(r.status);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill status={r.displayStatus} />
        {r.displayStatus !== r.status && (
          <span className="text-xs text-[var(--muted)]">sin marcar</span>
        )}
        <span className="text-xs text-[var(--muted)]">{SOURCE_LABELS[r.source] ?? r.source}</span>
      </div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--text)]">
        <span className="flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-[var(--muted-2)]" />
          {r.timeLabel}–{r.endLabel}
        </span>
        <span className="flex items-center gap-1.5">
          <Users className="h-4 w-4 text-[var(--muted-2)]" />
          {r.partySize} pax
        </span>
        <span className="font-medium">
          {r.tableNames.length ? `Mesa ${r.tableNames.join(" + ")}` : "Sin mesa"}
        </span>
      </p>
      {r.phone && (
        <a href={`tel:${r.phone}`} className="flex items-center gap-1.5 text-sm text-[var(--teal-deep)] hover:underline">
          <Phone className="h-4 w-4" /> {r.phone}
        </a>
      )}
      {(r.allergies || r.notes || r.occasion) && (
        <div className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {r.allergies && (
            <p>
              <span className="font-semibold">Alergias:</span> {r.allergies}
            </p>
          )}
          {r.occasion && (
            <p>
              <span className="font-semibold">Ocasión:</span> {r.occasion}
            </p>
          )}
          {r.notes && <p className="whitespace-pre-line">{r.notes}</p>}
        </div>
      )}
      {active && (
        <Button size="sm" variant="outline" className="w-full" onClick={onReassign} disabled={busy}>
          <ArrowRightLeft className="h-4 w-4" />
          {r.tableIds.length ? "Cambiar de mesa" : "Asignar mesa"}
        </Button>
      )}
      {transitions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {transitions.map((to) => (
            <Button
              key={to}
              size="sm"
              disabled={busy}
              variant={to === "CANCELLED" ? "destructive" : to === "SEATED" || to === "RELEASED" ? "default" : "outline"}
              onClick={() => {
                if (to === "CANCELLED" && !window.confirm(`¿Cancelar la reserva de ${r.guestName}?`)) return;
                if (to === "NO_SHOW" && !window.confirm(`¿Marcar a ${r.guestName} como no show?`)) return;
                onStatus(to);
              }}
              className="min-h-10"
            >
              {STATUS_ACTION_LABELS[to]}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function TablePanel({
  table,
  current,
  next,
  unassigned,
  busy,
  onClose,
  onWalkIn,
  onAssignReservation,
  onReassign,
  onStatus,
  onBlock,
}: {
  table: LiveTable;
  current?: LiveReservation;
  next?: LiveReservation;
  unassigned: LiveReservation[];
  busy: boolean;
  onClose: () => void;
  onWalkIn: () => void;
  onAssignReservation: (r: LiveReservation) => void;
  onReassign: (r: LiveReservation) => void;
  onStatus: (r: LiveReservation, status: ReservationStatusValue) => void;
  onBlock: (blocked: boolean) => void;
}) {
  const fitting = unassigned.filter((r) => r.partySize <= table.maxCapacity);
  const stateLabel = {
    FREE: "Libre",
    RESERVED: "Reservada",
    OCCUPIED: "Ocupada",
    BLOCKED: "Bloqueada",
  }[table.state];
  return (
    <Panel
      title={`Mesa ${table.name}`}
      onClose={onClose}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-3">
          <span>
            {table.minCapacity === table.maxCapacity ? table.maxCapacity : `${table.minCapacity}–${table.maxCapacity}`} pax
          </span>
          <span className="font-semibold text-[var(--ink)]">{stateLabel}</span>
          {!table.onlineBookable && <span className="text-amber-700">Guardada para walk-in/teléfono</span>}
          {table.state === "OCCUPIED" && table.seatedMinutes !== null && (
            <span className={table.overtime ? "font-semibold text-red-700" : undefined}>
              Sentados hace {formatDuration(table.seatedMinutes)}
              {table.overtime && " · pasada de tiempo"}
            </span>
          )}
        </span>
      }
    >
      {current ? (
        <div className="rounded-xl border border-[var(--line)] p-3">
          <p className="mb-2 font-semibold text-[var(--ink)]">{current.guestName}</p>
          <ReservationCard
            reservation={current}
            busy={busy}
            onReassign={() => onReassign(current)}
            onStatus={(s) => onStatus(current, s)}
          />
        </div>
      ) : table.state === "FREE" ? (
        <div className="space-y-3">
          <p className="text-sm text-[var(--text)]">
            {table.freeMinutes === null
              ? "Libre el resto del día."
              : table.freeMinutes > 0
                ? `Libre durante ${formatDuration(table.freeMinutes)} (hasta la siguiente reserva).`
                : "La siguiente reserva está a punto de llegar."}
          </p>
          <Button className="w-full" onClick={onWalkIn} disabled={busy}>
            <Footprints className="h-4 w-4" /> Sentar walk-in
          </Button>
          {fitting.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted-2)]">
                Asignar una reserva sin mesa
              </p>
              <ul className="space-y-1.5">
                {fitting.slice(0, 6).map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAssignReservation(r)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2.5 text-left text-sm hover:border-[var(--teal)] disabled:opacity-50"
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-semibold tabular-nums">{r.timeLabel}</span> {r.guestName}
                      </span>
                      <span className="shrink-0 text-xs text-[var(--muted)]">{r.partySize} pax</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}

      {next && next.id !== current?.id && (
        <p className="rounded-xl bg-[var(--bg-2)] px-3 py-2 text-sm text-[var(--text)]">
          Siguiente: <span className="font-semibold tabular-nums">{next.timeLabel}</span> · {next.guestName} ({next.partySize} pax)
        </p>
      )}
      {table.upcomingCount > 1 && (
        <p className="text-xs text-[var(--muted)]">{table.upcomingCount} reservas hoy en esta mesa.</p>
      )}

      <Button
        size="sm"
        variant="ghost"
        onClick={() => onBlock(!table.blocked)}
        disabled={busy}
        className="w-full"
      >
        {table.blocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
        {table.blocked ? "Desbloquear mesa" : "Bloquear mesa (no se asigna ni se ofrece)"}
      </Button>
    </Panel>
  );
}

function SuggestionList({
  suggestions,
  suggesting,
  busy,
  onPick,
  actionLabel,
}: {
  suggestions: TableSuggestion[] | null;
  suggesting: boolean;
  busy: boolean;
  onPick: (s: TableSuggestion) => void;
  actionLabel: string;
}) {
  if (suggesting) {
    return (
      <div className="space-y-2" aria-busy>
        <div className="h-12 animate-pulse rounded-xl bg-[var(--bg-2)]" />
        <div className="h-12 animate-pulse rounded-xl bg-[var(--bg-2)]" />
      </div>
    );
  }
  if (!suggestions) return null;
  if (suggestions.length === 0) {
    return (
      <p className="rounded-xl bg-[var(--bg-2)] px-3 py-2.5 text-sm text-[var(--muted)]">
        No hay mesas libres que encajen para todo el tiempo. Elige mesas a mano en el plano.
      </p>
    );
  }
  return (
    <ul className="space-y-1.5">
      {suggestions.map((s, i) => (
        <li key={s.tableIds.join("+")}>
          <button
            type="button"
            disabled={busy}
            onClick={() => onPick(s)}
            className={cn(
              "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors disabled:opacity-50",
              i === 0
                ? "border-[var(--teal)] bg-[var(--teal-soft)] hover:bg-[var(--teal-soft)]/70"
                : "border-[var(--line)] hover:border-[var(--teal)]",
            )}
          >
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                {i === 0 && <Sparkles className="h-3.5 w-3.5 text-[var(--teal-deep)]" aria-label="Mejor opción" />}
                {s.kind === "combination" ? s.label : `Mesa ${s.label}`}
              </span>
              <span className="block truncate text-xs text-[var(--muted)]">{s.rationale}</span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-[var(--teal-deep)]">{actionLabel}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function PickedTables({
  picked,
  tablesById,
  capacity,
  partySize,
}: {
  picked: string[];
  tablesById: Map<string, LiveTable>;
  capacity: number;
  partySize?: number;
}) {
  if (picked.length === 0) {
    return <p className="text-sm text-[var(--muted)]">Ninguna mesa elegida todavía.</p>;
  }
  const short = partySize !== undefined && capacity < partySize;
  return (
    <p className="text-sm">
      <span className="font-semibold text-[var(--ink)]">
        {picked.map((id) => tablesById.get(id)?.name ?? "?").join(" + ")}
      </span>{" "}
      <span className={short ? "font-semibold text-red-700" : "text-[var(--muted)]"}>
        · {capacity} plazas{short ? ` (faltan ${partySize! - capacity})` : ""}
      </span>
    </p>
  );
}

function AssignPanel({
  reservation,
  picked,
  pickedCapacity,
  tablesById,
  suggestions,
  suggesting,
  busy,
  onAssign,
  onCancel,
}: {
  reservation?: LiveReservation;
  picked: string[];
  pickedCapacity: number;
  tablesById: Map<string, LiveTable>;
  suggestions: TableSuggestion[] | null;
  suggesting: boolean;
  busy: boolean;
  onAssign: (tableIds: string[]) => void;
  onCancel: () => void;
}) {
  if (!reservation) {
    return (
      <Panel title="Reserva no disponible" onClose={onCancel}>
        <p className="text-sm text-[var(--muted)]">La reserva ya no está en este turno.</p>
      </Panel>
    );
  }
  return (
    <Panel
      title={reservation.tableIds.length ? "Cambiar de mesa" : "Asignar mesa"}
      onClose={onCancel}
      subtitle={`${reservation.timeLabel} · ${reservation.guestName} · ${reservation.partySize} pax${
        reservation.tableNames.length ? ` · ahora en ${reservation.tableNames.join(" + ")}` : ""
      }`}
    >
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted-2)]">
          <Sparkles className="h-3.5 w-3.5" /> Sugerencias
        </p>
        <SuggestionList
          suggestions={suggestions}
          suggesting={suggesting}
          busy={busy}
          actionLabel="Asignar"
          onPick={(s) => onAssign(s.tableIds)}
        />
      </div>
      <div className="space-y-2 border-t border-[var(--line)] pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-2)]">O elige en el plano</p>
        <PickedTables picked={picked} tablesById={tablesById} capacity={pickedCapacity} partySize={reservation.partySize} />
        <div className="flex gap-2">
          <Button className="flex-1" disabled={busy || picked.length === 0} onClick={() => onAssign(picked)}>
            Confirmar
          </Button>
          <Button variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        </div>
      </div>
    </Panel>
  );
}

function WalkInPanel({
  picked,
  pickedCapacity,
  tablesById,
  suggestions,
  suggesting,
  busy,
  onSuggest,
  onPick,
  onSeat,
  onCancel,
}: {
  picked: string[];
  pickedCapacity: number;
  tablesById: Map<string, LiveTable>;
  suggestions: TableSuggestion[] | null;
  suggesting: boolean;
  busy: boolean;
  onSuggest: (partySize: number) => void;
  onPick: (tableIds: string[]) => void;
  onSeat: (input: { tableIds: string[]; partySize: number; firstName?: string; phone?: string; notes?: string }) => void;
  onCancel: () => void;
}) {
  const initialSize = picked[0] ? Math.min(2, tablesById.get(picked[0])?.maxCapacity ?? 2) : 2;
  const [partySize, setPartySize] = useState(initialSize);
  const [firstName, setFirstName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  const blockedPick = picked.some((id) => {
    const t = tablesById.get(id);
    return t && t.state !== "FREE";
  });

  return (
    <Panel title="Sentar walk-in" subtitle="Clientes sin reserva: entran sentados directamente." onClose={onCancel}>
      <div>
        <p className="mb-1.5 text-sm font-medium text-[var(--ink)]">Personas</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Una persona menos"
            disabled={partySize <= 1}
            onClick={() => setPartySize((n) => Math.max(1, n - 1))}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-strong)] disabled:opacity-40"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-12 text-center font-display text-2xl font-bold tabular-nums" aria-live="polite">
            {partySize}
          </span>
          <button
            type="button"
            aria-label="Una persona más"
            disabled={partySize >= 40}
            onClick={() => setPartySize((n) => Math.min(40, n + 1))}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-strong)] disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
          <Button size="sm" variant="outline" className="ml-auto" onClick={() => onSuggest(partySize)} disabled={suggesting}>
            <Sparkles className="h-4 w-4" /> Sugerir mesa
          </Button>
        </div>
      </div>

      <SuggestionList
        suggestions={suggestions}
        suggesting={suggesting}
        busy={busy}
        actionLabel="Elegir"
        onPick={(s) => onPick(s.tableIds)}
      />

      <div className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-2)]">Mesas (toca en el plano)</p>
        <PickedTables picked={picked} tablesById={tablesById} capacity={pickedCapacity} partySize={partySize} />
        {blockedPick && (
          <p className="flex items-center gap-1.5 text-xs text-amber-800">
            <Ban className="h-3.5 w-3.5" /> Alguna mesa elegida no está libre ahora.
          </p>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Input aria-label="Nombre (opcional)" placeholder="Nombre (opcional)" value={firstName} maxLength={60} onChange={(e) => setFirstName(e.target.value)} className="h-10" />
        <Input aria-label="Teléfono (opcional)" placeholder="Teléfono (opcional)" type="tel" value={phone} maxLength={30} onChange={(e) => setPhone(e.target.value)} className="h-10" />
      </div>
      <Input aria-label="Nota (opcional)" placeholder="Nota (opcional)" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} className="h-10" />

      <Button
        className="w-full"
        disabled={busy || picked.length === 0}
        onClick={() =>
          onSeat({
            tableIds: picked,
            partySize,
            firstName: firstName || undefined,
            phone: phone || undefined,
            notes: notes || undefined,
          })
        }
      >
        <Footprints className="h-4 w-4" />
        {picked.length === 0 ? "Elige una mesa" : `Sentar ${partySize} en ${picked.map((id) => tablesById.get(id)?.name).join(" + ")}`}
      </Button>
    </Panel>
  );
}

function QueuePanel({
  queue,
  onSelect,
  onAssign,
}: {
  queue: { unassigned: LiveReservation[]; upcoming: LiveReservation[]; inHouse: LiveReservation[] };
  onSelect: (r: LiveReservation) => void;
  onAssign: (r: LiveReservation) => void;
}) {
  const [tab, setTab] = useState<"unassigned" | "upcoming" | "inHouse">(
    queue.unassigned.length ? "unassigned" : "upcoming",
  );
  const tabs = [
    { id: "unassigned" as const, label: "Sin mesa", list: queue.unassigned },
    { id: "upcoming" as const, label: "Próximas", list: queue.upcoming },
    { id: "inHouse" as const, label: "En sala", list: queue.inHouse },
  ];
  const current = tabs.find((t) => t.id === tab)!;
  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-soft">
      <div className="flex border-b border-[var(--line)]" role="tablist" aria-label="Reservas del turno">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex-1 border-b-2 px-2 py-3 text-sm font-semibold transition-colors",
              tab === t.id
                ? "border-[var(--teal-deep)] text-[var(--ink)]"
                : "border-transparent text-[var(--muted)] hover:text-[var(--ink)]",
            )}
          >
            {t.label}
            <span
              className={cn(
                "ml-1.5 rounded-full px-1.5 py-0.5 text-xs",
                t.id === "unassigned" && t.list.length > 0 ? "bg-amber-100 text-amber-800" : "bg-[var(--bg-2)] text-[var(--muted)]",
              )}
            >
              {t.list.length}
            </span>
          </button>
        ))}
      </div>
      {current.list.length === 0 ? (
        <p className="p-6 text-center text-sm text-[var(--muted)]">
          {tab === "unassigned"
            ? "Todas las reservas del turno tienen mesa."
            : tab === "upcoming"
              ? "No quedan reservas por llegar."
              : "Nadie en sala ahora mismo."}
        </p>
      ) : (
        <ul className="max-h-[60vh] divide-y divide-[var(--line)] overflow-auto">
          {current.list.map((r) => (
            <li key={r.id} className="flex items-center gap-2 px-3 py-2.5">
              <button
                type="button"
                onClick={() => onSelect(r)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex items-center gap-2">
                  <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", statusColors(r.displayStatus).dot)} />
                  <span className="font-semibold tabular-nums text-[var(--ink)]">{r.timeLabel}</span>
                  <span className="truncate text-sm text-[var(--text)]">{r.guestName}</span>
                </span>
                <span className="ml-[18px] block text-xs text-[var(--muted)]">
                  {r.partySize} pax
                  {r.tableNames.length ? ` · Mesa ${r.tableNames.join(" + ")}` : ""}
                  {r.allergies ? " · alergias" : ""}
                </span>
              </button>
              {tab === "unassigned" && (
                <Button size="sm" variant="outline" onClick={() => onAssign(r)}>
                  Asignar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
