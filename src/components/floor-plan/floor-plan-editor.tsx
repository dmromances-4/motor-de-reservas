"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Circle,
  Copy,
  Grid3x3,
  Link2,
  Maximize2,
  Minus,
  Plus,
  Redo2,
  RectangleHorizontal,
  RotateCw,
  Save,
  Square,
  Trash2,
  Undo2,
  Unlink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Toggle } from "@/components/settings/form-kit";
import { saveFloorLayoutAction } from "@/app/actions/floor-plan";
import {
  applyChange,
  canRedo,
  canUndo,
  commit,
  createHistory,
  redo,
  undo,
  type History,
} from "@/domain/floor-plan/history";
import {
  ELEMENT_KINDS,
  ELEMENT_PRESETS,
  SHAPE_PRESETS,
  TABLE_SHAPES,
  ZOOM_MAX,
  ZOOM_MIN,
  clamp,
  clampZoom,
  duplicateItems,
  findFreeSpot,
  isTableItem,
  lockAspectFor,
  makeTempId,
  moveItem,
  nextTableName,
  normalizeRotation,
  pruneCombinations,
  resizeItem,
  rotationFromPointer,
  suggestCombinationCapacity,
  validateLayout,
  zoneSummary,
  MAX_CANVAS,
  MIN_CANVAS,
  type ElementKind,
  type FloorLayout,
  type LayoutCombination,
  type LayoutElement,
  type LayoutItem,
  type LayoutTable,
  type LayoutZone,
  type TableShape as TableShapeKind,
} from "@/domain/floor-plan/layout";
import { cn } from "@/lib/utils";
import { FloorElementShape, ScaledCanvas, TableShape, computeFit } from "./floor-shapes";

const GRID = 10;

const SHAPE_ICONS: Record<TableShapeKind, React.ComponentType<{ className?: string }>> = {
  square: Square,
  round: Circle,
  rect: RectangleHorizontal,
  bar: Circle,
};

type DragState =
  | {
      kind: "move";
      pointerId: number;
      startX: number;
      startY: number;
      origins: Map<string, { posX: number; posY: number }>;
      moved: boolean;
    }
  | {
      kind: "resize";
      pointerId: number;
      startX: number;
      startY: number;
      origin: LayoutItem;
    }
  | {
      kind: "rotate";
      pointerId: number;
      center: { x: number; y: number };
    };

function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

export function FloorPlanEditor({
  venueId,
  initialLayout,
}: {
  venueId: string;
  initialLayout: FloorLayout;
}) {
  const [history, setHistory] = useState<History<FloorLayout>>(() => createHistory(initialLayout));
  const [saved, setSaved] = useState<FloorLayout>(initialLayout);
  const layout = history.present;
  const dirty = layout !== saved;

  const [zoneId, setZoneId] = useState<string>(initialLayout.zones[0]?.id ?? "");
  const zone = layout.zones.find((z) => z.id === zoneId) ?? layout.zones[0];
  const [selection, setSelection] = useState<string[]>([]);
  const [multiSelect, setMultiSelect] = useState(false);
  const [highlightCombo, setHighlightCombo] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const issues = useMemo(() => validateLayout(layout), [layout]);
  const issueIds = useMemo(() => new Set(issues.map((i) => i.itemId).filter(Boolean)), [issues]);
  const venueTableNames = useMemo(
    () => layout.zones.flatMap((z) => z.tables.map((t) => t.name)),
    [layout],
  );

  // ── Cambios ───────────────────────────────────────────────────────────────

  const change = useCallback(
    (fn: (layout: FloorLayout) => FloorLayout, transient = false) => {
      setHistory((h) => applyChange(h, fn(h.present), { transient }));
    },
    [],
  );

  const changeZone = useCallback(
    (id: string, fn: (zone: LayoutZone) => LayoutZone, transient = false) => {
      change(
        (l) => ({ zones: l.zones.map((z) => (z.id === id ? fn(z) : z)) }),
        transient,
      );
    },
    [change],
  );

  const updateItems = useCallback(
    (ids: string[], fn: (item: LayoutItem) => LayoutItem, transient = false) => {
      if (!zone) return;
      const wanted = new Set(ids);
      changeZone(
        zone.id,
        (z) => ({
          ...z,
          tables: z.tables.map((t) => (wanted.has(t.id) ? (fn(t) as LayoutTable) : t)),
          elements: z.elements.map((e) => (wanted.has(e.id) ? (fn(e) as LayoutElement) : e)),
        }),
        transient,
      );
    },
    [zone, changeZone],
  );

  const items = useMemo<LayoutItem[]>(
    () => (zone ? [...zone.elements, ...zone.tables] : []),
    [zone],
  );
  const selectedItems = items.filter((i) => selection.includes(i.id));
  const selectedTables = selectedItems.filter(isTableItem);

  // ── Ajuste y zoom ─────────────────────────────────────────────────────────

  const fit = useCallback(() => {
    if (zone) setZoom(computeFit(viewportRef.current, zone.layoutWidth, 1.25));
  }, [zone]);

  const zoneWidth = zone?.layoutWidth;
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !zoneWidth) return;
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) {
        first = false;
        setZoom(computeFit(el, zoneWidth, 1.25));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [zoneId, zoneWidth]);

  // ── Aviso de cambios sin guardar ──────────────────────────────────────────

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || e.defaultPrevented) return;
      if (!window.confirm("Tienes cambios sin guardar en el plano. ¿Salir sin guardar?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  // ── Acciones ──────────────────────────────────────────────────────────────

  function addTable(shape: TableShapeKind) {
    if (!zone) return;
    const preset = SHAPE_PRESETS[shape];
    const spot = findFreeSpot(zone, preset);
    const table: LayoutTable = {
      id: makeTempId(),
      name: nextTableName(
        zone.tables.map((t) => t.name),
        venueTableNames,
      ),
      shape,
      minCapacity: preset.minCapacity,
      maxCapacity: preset.maxCapacity,
      width: preset.width,
      height: preset.height,
      rotation: 0,
      onlineBookable: true,
      ...spot,
    };
    changeZone(zone.id, (z) => ({ ...z, tables: [...z.tables, table] }));
    setSelection([table.id]);
  }

  function addElement(kind: ElementKind) {
    if (!zone) return;
    const preset = ELEMENT_PRESETS[kind];
    const spot = findFreeSpot(zone, preset, { gap: 4 });
    const element: LayoutElement = {
      id: makeTempId(),
      kind,
      label: preset.defaultLabel,
      width: preset.width,
      height: preset.height,
      rotation: 0,
      ...spot,
    };
    changeZone(zone.id, (z) => ({ ...z, elements: [...z.elements, element] }));
    setSelection([element.id]);
  }

  const removeSelected = useCallback(() => {
    if (!zone || selection.length === 0) return;
    const wanted = new Set(selection);
    changeZone(zone.id, (z) => {
      const next = {
        ...z,
        tables: z.tables.filter((t) => !wanted.has(t.id)),
        elements: z.elements.filter((e) => !wanted.has(e.id)),
      };
      return { ...next, combinations: pruneCombinations(next) };
    });
    setSelection([]);
  }, [zone, selection, changeZone]);

  const duplicateSelected = useCallback(() => {
    if (!zone || selection.length === 0) return;
    const { zone: next, newIds } = duplicateItems(zone, selection, venueTableNames);
    changeZone(zone.id, () => next);
    setSelection(newIds);
  }, [zone, selection, venueTableNames, changeZone]);

  function combineSelected() {
    if (!zone || selectedTables.length < 2) return;
    const capacity = suggestCombinationCapacity(selectedTables);
    const combo: LayoutCombination = {
      id: makeTempId(),
      name: selectedTables.map((t) => t.name).join("+"),
      tableIds: selectedTables.map((t) => t.id),
      ...capacity,
    };
    changeZone(zone.id, (z) => ({ ...z, combinations: [...z.combinations, combo] }));
    setNotice({ tone: "ok", text: `Combinación ${combo.name} creada (${combo.minCapacity}–${combo.maxCapacity} pax).` });
  }

  function addZone() {
    const base = ["Salón", "Terraza", "Barra", "Reservado", "Planta alta"];
    const used = new Set(layout.zones.map((z) => z.name));
    const name = base.find((n) => !used.has(n)) ?? `Zona ${layout.zones.length + 1}`;
    const newZone: LayoutZone = {
      id: makeTempId(),
      name,
      layoutWidth: 900,
      layoutHeight: 600,
      backgroundUrl: null,
      tables: [],
      elements: [],
      combinations: [],
    };
    change((l) => ({ zones: [...l.zones, newZone] }));
    setZoneId(newZone.id);
    setSelection([]);
  }

  function removeZone(id: string) {
    const target = layout.zones.find((z) => z.id === id);
    if (!target) return;
    const msg =
      target.tables.length > 0
        ? `¿Borrar la zona "${target.name}" y sus ${target.tables.length} mesas? Se aplicará al guardar.`
        : `¿Borrar la zona "${target.name}"?`;
    if (!window.confirm(msg)) return;
    change((l) => ({ zones: l.zones.filter((z) => z.id !== id) }));
    const rest = layout.zones.filter((z) => z.id !== id);
    setZoneId(rest[0]?.id ?? "");
    setSelection([]);
  }

  const doUndo = useCallback(() => {
    setHistory((h) => undo(h));
  }, []);
  const doRedo = useCallback(() => {
    setHistory((h) => redo(h));
  }, []);

  async function save() {
    if (saving) return;
    if (issues.length > 0) {
      setNotice({ tone: "error", text: issues[0].message });
      const zoneOfIssue = issues[0].zoneId;
      if (zoneOfIssue !== zone?.id) setZoneId(zoneOfIssue);
      if (issues[0].itemId) setSelection([issues[0].itemId]);
      return;
    }
    setSaving(true);
    setNotice(null);
    const zoneIndex = layout.zones.findIndex((z) => z.id === zone?.id);
    const result = await saveFloorLayoutAction(venueId, layout);
    setSaving(false);
    if (!result.ok) {
      setNotice({ tone: "error", text: result.error });
      return;
    }
    setHistory(createHistory(result.data));
    setSaved(result.data);
    setZoneId(result.data.zones[Math.max(0, zoneIndex)]?.id ?? result.data.zones[0]?.id ?? "");
    setSelection([]);
    setNotice({ tone: "ok", text: "Plano guardado. Ya se ve en el modo En vivo y en la vista Host." });
  }

  // ── Teclado ───────────────────────────────────────────────────────────────

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveRef.current();
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) doRedo();
        else doUndo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        doRedo();
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selection.length) {
          e.preventDefault();
          removeSelected();
        }
      } else if (e.key === "Escape") {
        setSelection([]);
      } else if (e.key.startsWith("Arrow") && selection.length && zone) {
        e.preventDefault();
        const step = e.altKey ? 1 : GRID;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        updateItems(selection, (item) =>
          moveItem(item, item, { dx, dy }, zone, e.altKey ? 1 : 0),
        );
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selection, zone, doUndo, doRedo, duplicateSelected, removeSelected, updateItems]);

  // ── Puntero (ratón y táctil) ──────────────────────────────────────────────

  function onItemPointerDown(e: React.PointerEvent, item: LayoutItem) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const additive = e.shiftKey || e.metaKey || e.ctrlKey || multiSelect;
    let ids = selection;
    if (additive) {
      ids = selection.includes(item.id)
        ? selection.filter((id) => id !== item.id)
        : [...selection, item.id];
      setSelection(ids);
      if (!ids.includes(item.id)) return;
    } else if (!selection.includes(item.id)) {
      ids = [item.id];
      setSelection(ids);
    }
    const origins = new Map<string, { posX: number; posY: number }>();
    for (const it of items) if (ids.includes(it.id)) origins.set(it.id, { posX: it.posX, posY: it.posY });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: "move",
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origins,
      moved: false,
    };
  }

  function onResizePointerDown(e: React.PointerEvent, item: LayoutItem) {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { kind: "resize", pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, origin: item };
  }

  function onRotatePointerDown(e: React.PointerEvent) {
    e.stopPropagation();
    const host = (e.currentTarget as HTMLElement).parentElement;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: "rotate",
      pointerId: e.pointerId,
      center: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
    };
  }

  function onPointerMove(e: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !zone) return;
    if (drag.kind === "move") {
      const dx = (e.clientX - drag.startX) / zoom;
      const dy = (e.clientY - drag.startY) / zoom;
      if (!drag.moved && Math.hypot(dx, dy) < 3) return;
      drag.moved = true;
      updateItems(
        [...drag.origins.keys()],
        (item) => moveItem(item, drag.origins.get(item.id)!, { dx, dy }, zone, showGrid ? GRID : 1),
        true,
      );
    } else if (drag.kind === "resize") {
      const dx = (e.clientX - drag.startX) / zoom;
      const dy = (e.clientY - drag.startY) / zoom;
      updateItems(
        [drag.origin.id],
        () =>
          resizeItem(drag.origin, { dx, dy }, {
            grid: showGrid ? GRID : 1,
            lockAspect: lockAspectFor(drag.origin),
            canvas: zone,
          }),
        true,
      );
    } else {
      const rotation = rotationFromPointer(drag.center, { x: e.clientX, y: e.clientY }, e.shiftKey ? 1 : 15);
      updateItems(selection.slice(0, 1), (item) => ({ ...item, rotation }), true);
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setHistory((h) => commit(h));
  }

  function onCanvasPointerDown(e: React.PointerEvent) {
    if (e.target === e.currentTarget) setSelection([]);
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (!zone) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--line-strong)] bg-[var(--surface)] p-10 text-center">
        <p className="font-display text-lg font-semibold text-[var(--ink)]">Aún no hay salas en el plano</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted)]">
          Crea la primera zona (Salón, Terraza, Reservado…) y añade mesas, barras y paredes para
          dibujar tu local.
        </p>
        <Button className="mt-5" onClick={addZone}>
          <Plus className="h-4 w-4" /> Crear primera zona
        </Button>
        {dirty && (
          <Button variant="outline" className="ml-2 mt-5" onClick={() => void save()} disabled={saving}>
            Guardar
          </Button>
        )}
      </div>
    );
  }

  const summary = zoneSummary(zone);
  const single = selectedItems.length === 1 ? selectedItems[0] : null;
  const highlighted = new Set(
    zone.combinations.find((c) => c.id === highlightCombo)?.tableIds ?? [],
  );

  return (
    <div className="space-y-4">
      {/* Zonas */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Zonas del local">
        {layout.zones.map((z) => (
          <button
            key={z.id}
            type="button"
            role="tab"
            aria-selected={z.id === zone.id}
            onClick={() => {
              setZoneId(z.id);
              setSelection([]);
            }}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
              z.id === zone.id
                ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                : "border-[var(--line-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--teal)]",
            )}
          >
            {z.name || "Sin nombre"}
            <span className={cn("ml-2 text-xs font-medium", z.id === zone.id ? "text-white/70" : "text-[var(--muted-2)]")}>
              {z.tables.length}
            </span>
          </button>
        ))}
        <Button variant="ghost" size="sm" onClick={addZone}>
          <Plus className="h-4 w-4" /> Zona
        </Button>
      </div>

      {/* Barra de herramientas */}
      <div className="sticky top-[76px] z-[5] flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)]/95 p-2 shadow-soft backdrop-blur">
        <div className="flex flex-wrap items-center gap-1" aria-label="Añadir mesa">
          <span className="px-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted-2)]">Mesa</span>
          {TABLE_SHAPES.map((shape) => {
            const Icon = SHAPE_ICONS[shape];
            return (
              <ToolButton key={shape} label={`Añadir mesa ${SHAPE_PRESETS[shape].label.toLowerCase()}`} onClick={() => addTable(shape)}>
                <Icon className={cn("h-4 w-4", shape === "bar" && "h-2.5 w-2.5")} />
                <span className="hidden xl:inline">{SHAPE_PRESETS[shape].label}</span>
              </ToolButton>
            );
          })}
        </div>
        <Divider />
        <div className="flex flex-wrap items-center gap-1" aria-label="Añadir elemento">
          <span className="px-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted-2)]">Sala</span>
          {ELEMENT_KINDS.map((kind) => (
            <ToolButton key={kind} label={`Añadir ${ELEMENT_PRESETS[kind].label.toLowerCase()}`} onClick={() => addElement(kind)}>
              <span className="text-xs">{ELEMENT_PRESETS[kind].label}</span>
            </ToolButton>
          ))}
        </div>
        <Divider />
        <div className="flex items-center gap-1">
          <ToolButton label="Deshacer (Ctrl+Z)" onClick={doUndo} disabled={!canUndo(history)}>
            <Undo2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Rehacer (Ctrl+Shift+Z)" onClick={doRedo} disabled={!canRedo(history)}>
            <Redo2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Duplicar (Ctrl+D)" onClick={duplicateSelected} disabled={!selection.length}>
            <Copy className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Borrar (Supr)" onClick={removeSelected} disabled={!selection.length}>
            <Trash2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            label="Selección múltiple (o Mayús + clic)"
            onClick={() => setMultiSelect((v) => !v)}
            pressed={multiSelect}
          >
            <span className="text-xs font-semibold">Varias</span>
          </ToolButton>
        </div>
        <Divider />
        <div className="flex items-center gap-1">
          <ToolButton label="Alejar" onClick={() => setZoom((z) => clampZoom(z - 0.1))} disabled={zoom <= ZOOM_MIN}>
            <Minus className="h-4 w-4" />
          </ToolButton>
          <span className="w-12 text-center text-xs font-semibold tabular-nums text-[var(--text)]" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <ToolButton label="Acercar" onClick={() => setZoom((z) => clampZoom(z + 0.1))} disabled={zoom >= ZOOM_MAX}>
            <Plus className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Ajustar al ancho" onClick={fit}>
            <Maximize2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Rejilla e imán" onClick={() => setShowGrid((v) => !v)} pressed={showGrid}>
            <Grid3x3 className="h-4 w-4" />
          </ToolButton>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {dirty ? (
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800" role="status">
              Cambios sin guardar
            </span>
          ) : (
            <span className="hidden text-xs text-[var(--muted)] sm:inline" role="status">
              Todo guardado
            </span>
          )}
          <Button size="sm" onClick={() => void save()} disabled={!dirty || saving}>
            <Save className="h-4 w-4" />
            {saving ? "Guardando…" : "Guardar"}
          </Button>
        </div>
      </div>

      {notice && (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm",
            notice.tone === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800",
          )}
        >
          <span className="flex items-start gap-2">
            {notice.tone === "error" && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
            {notice.text}
          </span>
          <button type="button" className="text-xs font-semibold underline" onClick={() => setNotice(null)}>
            Cerrar
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Lienzo */}
        <div className="min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--muted)]">
            <span>
              {summary.tables} mesas · {summary.seats} plazas · {zone.elements.length} elementos
            </span>
            <span className="hidden md:inline">
              Arrastra para mover · asa inferior para redimensionar · asa superior para girar
            </span>
          </div>
          <div
            ref={viewportRef}
            className="max-h-[70vh] overflow-auto rounded-xl"
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <ScaledCanvas
              layoutWidth={zone.layoutWidth}
              layoutHeight={zone.layoutHeight}
              zoom={zoom}
              grid={showGrid ? GRID * 2 : null}
              backgroundUrl={zone.backgroundUrl}
              onPointerDown={onCanvasPointerDown}
              label={`Plano de ${zone.name}`}
            >
              {zone.elements.map((el) => {
                const selected = selection.includes(el.id);
                return (
                  <FloorElementShape
                    key={el.id}
                    element={el}
                    role="button"
                    tabIndex={0}
                    aria-label={`${ELEMENT_PRESETS[el.kind].label}${el.label ? ` ${el.label}` : ""}`}
                    aria-pressed={selected}
                    onPointerDown={(e) => onItemPointerDown(e, el)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelection([el.id]);
                      }
                    }}
                    className={cn(
                      "cursor-move touch-none select-none outline-none",
                      selected && "ring-2 ring-[var(--indigo)] ring-offset-2",
                    )}
                    overlay={selected && selection.length === 1 ? <Handles item={el} zoom={zoom} onResize={onResizePointerDown} onRotate={onRotatePointerDown} /> : null}
                  />
                );
              })}
              {zone.tables.map((t) => {
                const selected = selection.includes(t.id);
                const invalid = issueIds.has(t.id);
                return (
                  <TableShape
                    key={t.id}
                    table={t}
                    role="button"
                    tabIndex={0}
                    aria-label={`Mesa ${t.name}, ${t.minCapacity} a ${t.maxCapacity} personas${t.onlineBookable ? "" : ", solo walk-in y teléfono"}`}
                    aria-pressed={selected}
                    onPointerDown={(e) => onItemPointerDown(e, t)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelection([t.id]);
                      }
                    }}
                    className="cursor-move touch-none select-none outline-none"
                    surfaceClassName={cn(
                      "bg-white",
                      t.onlineBookable ? "border-[var(--ink-soft)]/50" : "border-dashed border-amber-600",
                      selected && "border-[var(--indigo)] bg-[var(--indigo-soft)]",
                      highlighted.has(t.id) && "border-[var(--teal-deep)] bg-[var(--teal-soft)]",
                      invalid && "border-red-500 bg-red-50",
                    )}
                    overlay={selected && selection.length === 1 ? <Handles item={t} zoom={zoom} onResize={onResizePointerDown} onRotate={onRotatePointerDown} /> : null}
                  >
                    <span className="text-[13px] font-bold text-[var(--ink)]">{t.name}</span>
                    {t.shape !== "bar" && (
                      <span className="text-[10px] font-medium text-[var(--muted)]">
                        {t.minCapacity === t.maxCapacity ? t.maxCapacity : `${t.minCapacity}-${t.maxCapacity}`} pax
                      </span>
                    )}
                  </TableShape>
                );
              })}
            </ScaledCanvas>
          </div>
          <p className="mt-2 px-1 text-[11px] text-[var(--muted-2)]">
            Atajos: Ctrl+Z / Ctrl+Shift+Z deshacer y rehacer · Ctrl+D duplicar · Supr borrar · flechas mover
            (Alt = 1 px) · Ctrl+S guardar. Borde discontinuo ámbar = mesa guardada para walk-in/teléfono.
          </p>
        </div>

        {/* Propiedades */}
        <aside className="min-w-0 space-y-4" aria-label="Propiedades">
          {single && isTableItem(single) ? (
            <TableProperties
              table={single}
              combinations={zone.combinations.filter((c) => c.tableIds.includes(single.id))}
              onChange={(patch, transient) => updateItems([single.id], (it) => ({ ...it, ...patch }) as LayoutItem, transient)}
              onCommit={() => setHistory((h) => commit(h))}
              onDuplicate={duplicateSelected}
              onDelete={removeSelected}
              zone={zone}
            />
          ) : single ? (
            <ElementProperties
              element={single as LayoutElement}
              onChange={(patch, transient) => updateItems([single.id], (it) => ({ ...it, ...patch }) as LayoutItem, transient)}
              onCommit={() => setHistory((h) => commit(h))}
              onDuplicate={duplicateSelected}
              onDelete={removeSelected}
              zone={zone}
            />
          ) : selection.length > 1 ? (
            <Panel title={`${selection.length} elementos seleccionados`}>
              <p className="text-sm text-[var(--muted)]">
                Arrástralos juntos, duplícalos o bórralos.
                {selectedTables.length >= 2 && " Si se juntan para grupos, crea una combinación."}
              </p>
              <div className="flex flex-wrap gap-2">
                {selectedTables.length >= 2 && (
                  <Button size="sm" onClick={combineSelected}>
                    <Link2 className="h-4 w-4" /> Unir {selectedTables.length} mesas
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={duplicateSelected}>
                  <Copy className="h-4 w-4" /> Duplicar
                </Button>
                <Button size="sm" variant="outline" onClick={removeSelected}>
                  <Trash2 className="h-4 w-4" /> Borrar
                </Button>
              </div>
            </Panel>
          ) : (
            <ZoneProperties
              zone={zone}
              canDelete={layout.zones.length > 0}
              onChange={(patch, transient) => changeZone(zone.id, (z) => ({ ...z, ...patch }), transient)}
              onCommit={() => setHistory((h) => commit(h))}
              onDelete={() => removeZone(zone.id)}
            />
          )}

          <Panel title="Combinaciones para grupos">
            {zone.combinations.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                Selecciona varias mesas (Mayús + clic o «Varias») y pulsa «Unir mesas». El motor las
                ofrecerá a grupos cuando ninguna mesa sola baste.
              </p>
            ) : (
              <ul className="space-y-3">
                {zone.combinations.map((c) => (
                  <li
                    key={c.id}
                    className="rounded-xl border border-[var(--line)] p-3"
                    onMouseEnter={() => setHighlightCombo(c.id)}
                    onMouseLeave={() => setHighlightCombo(null)}
                    onFocus={() => setHighlightCombo(c.id)}
                    onBlur={() => setHighlightCombo(null)}
                  >
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label="Nombre de la combinación"
                        value={c.name}
                        className="h-9"
                        maxLength={40}
                        onChange={(e) =>
                          changeZone(zone.id, (z) => ({
                            ...z,
                            combinations: z.combinations.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)),
                          }), true)
                        }
                        onBlur={() => setHistory((h) => commit(h))}
                      />
                      <button
                        type="button"
                        aria-label={`Deshacer la combinación ${c.name}`}
                        title="Separar mesas"
                        className="rounded-full p-2 text-[var(--muted)] hover:bg-red-50 hover:text-red-700"
                        onClick={() =>
                          changeZone(zone.id, (z) => ({ ...z, combinations: z.combinations.filter((x) => x.id !== c.id) }))
                        }
                      >
                        <Unlink className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--muted)]">
                      {c.tableIds.map((id) => zone.tables.find((t) => t.id === id)?.name ?? "?").join(" + ")}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <NumberField
                        label="Mín. pax"
                        value={c.minCapacity}
                        min={1}
                        max={200}
                        onChange={(v) =>
                          changeZone(zone.id, (z) => ({
                            ...z,
                            combinations: z.combinations.map((x) => (x.id === c.id ? { ...x, minCapacity: v } : x)),
                          }))
                        }
                      />
                      <NumberField
                        label="Máx. pax"
                        value={c.maxCapacity}
                        min={1}
                        max={200}
                        onChange={(v) =>
                          changeZone(zone.id, (z) => ({
                            ...z,
                            combinations: z.combinations.map((x) => (x.id === c.id ? { ...x, maxCapacity: v } : x)),
                          }))
                        }
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {issues.length > 0 && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <p className="font-semibold">Revisa antes de guardar</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {issues.slice(0, 5).map((i, n) => (
                  <li key={n}>{i.message}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

// ── Piezas ──────────────────────────────────────────────────────────────────

function Divider() {
  return <span aria-hidden className="mx-1 hidden h-6 w-px bg-[var(--line)] sm:block" />;
}

function ToolButton({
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
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--bg-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] disabled:pointer-events-none disabled:opacity-40",
        pressed && "bg-[var(--indigo-soft)] text-[var(--indigo-deep)]",
      )}
    >
      {children}
    </button>
  );
}

function Handles({
  item,
  zoom,
  onResize,
  onRotate,
}: {
  item: LayoutItem;
  zoom: number;
  onResize: (e: React.PointerEvent, item: LayoutItem) => void;
  onRotate: (e: React.PointerEvent) => void;
}) {
  // Asas de tamaño constante en pantalla (≥ 24 px para dedo) pese al zoom.
  const size = Math.max(18, 26 / zoom);
  return (
    <>
      <span
        role="presentation"
        title="Girar"
        onPointerDown={onRotate}
        className="absolute left-1/2 flex -translate-x-1/2 cursor-grab touch-none items-center justify-center rounded-full border-2 border-[var(--indigo)] bg-white text-[var(--indigo)] shadow"
        style={{ width: size, height: size, top: -size * 1.6 }}
      >
        <RotateCw style={{ width: size * 0.55, height: size * 0.55 }} />
      </span>
      <span
        role="presentation"
        title="Redimensionar"
        onPointerDown={(e) => onResize(e, item)}
        className="absolute cursor-nwse-resize touch-none rounded-md border-2 border-[var(--indigo)] bg-white shadow"
        style={{ width: size * 0.8, height: size * 0.8, right: -size * 0.4, bottom: -size * 0.4 }}
      />
    </>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft">
      <h3 className="font-display text-base font-semibold text-[var(--ink)]">{title}</h3>
      {children}
    </section>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
  suffix,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  suffix?: string;
}) {
  return (
    <Field label={label}>
      {(props) => (
        <div className="relative">
          <Input
            {...props}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={Number.isFinite(value) ? value : ""}
            className="h-9 pr-8"
            onChange={(e) => {
              const n = Number(e.target.value);
              if (e.target.value !== "" && Number.isFinite(n)) onChange(clamp(Math.round(n), min, max));
            }}
          />
          {suffix && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted-2)]">
              {suffix}
            </span>
          )}
        </div>
      )}
    </Field>
  );
}

function GeometryFields({
  item,
  zone,
  onChange,
}: {
  item: LayoutItem;
  zone: LayoutZone;
  onChange: (patch: Partial<LayoutItem>) => void;
}) {
  const lock = lockAspectFor(item);
  return (
    <div className="grid grid-cols-2 gap-2">
      <NumberField
        label={lock ? "Tamaño" : "Ancho"}
        value={item.width}
        min={12}
        max={zone.layoutWidth}
        suffix="px"
        onChange={(v) => onChange(lock ? { width: v, height: v } : { width: v })}
      />
      {!lock && (
        <NumberField label="Alto" value={item.height} min={4} max={zone.layoutHeight} suffix="px" onChange={(v) => onChange({ height: v })} />
      )}
      <NumberField
        label="Giro"
        value={item.rotation}
        min={0}
        max={359}
        suffix="°"
        onChange={(v) => onChange({ rotation: normalizeRotation(v) })}
      />
      <div className="flex items-end gap-1 pb-0.5">
        {[0, 45, 90].map((deg) => (
          <button
            key={deg}
            type="button"
            onClick={() => onChange({ rotation: deg })}
            className={cn(
              "h-9 flex-1 rounded-lg border text-xs font-semibold",
              item.rotation === deg
                ? "border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--indigo-deep)]"
                : "border-[var(--line-strong)] text-[var(--text)] hover:border-[var(--teal)]",
            )}
          >
            {deg}°
          </button>
        ))}
      </div>
    </div>
  );
}

function ItemActions({ onDuplicate, onDelete }: { onDuplicate: () => void; onDelete: () => void }) {
  return (
    <div className="flex gap-2 pt-1">
      <Button size="sm" variant="outline" onClick={onDuplicate}>
        <Copy className="h-4 w-4" /> Duplicar
      </Button>
      <Button size="sm" variant="outline" className="hover:border-red-300 hover:text-red-700" onClick={onDelete}>
        <Trash2 className="h-4 w-4" /> Borrar
      </Button>
    </div>
  );
}

function TableProperties({
  table,
  zone,
  combinations,
  onChange,
  onCommit,
  onDuplicate,
  onDelete,
}: {
  table: LayoutTable;
  zone: LayoutZone;
  combinations: LayoutCombination[];
  onChange: (patch: Partial<LayoutTable>, transient?: boolean) => void;
  onCommit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <Panel title={`Mesa ${table.name || "sin nombre"}`}>
      <Field label="Nombre">
        {(props) => (
          <Input
            {...props}
            value={table.name}
            maxLength={20}
            className="h-9"
            onChange={(e) => onChange({ name: e.target.value }, true)}
            onBlur={onCommit}
          />
        )}
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-medium text-[var(--ink)]">Forma</p>
        <div className="grid grid-cols-4 gap-1.5">
          {TABLE_SHAPES.map((shape) => {
            const Icon = SHAPE_ICONS[shape];
            const active = table.shape === shape;
            return (
              <button
                key={shape}
                type="button"
                aria-pressed={active}
                title={SHAPE_PRESETS[shape].label}
                onClick={() => {
                  const p = SHAPE_PRESETS[shape];
                  onChange({
                    shape,
                    width: shape === "rect" ? Math.max(table.width, p.width) : p.width,
                    height: p.height,
                  });
                }}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-1 rounded-xl border text-[10px] font-semibold",
                  active
                    ? "border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--indigo-deep)]"
                    : "border-[var(--line-strong)] text-[var(--text)] hover:border-[var(--teal)]",
                )}
              >
                <Icon className={cn("h-4 w-4", shape === "bar" && "h-2.5 w-2.5")} />
                {SHAPE_PRESETS[shape].label.split(" ")[0]}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <NumberField label="Mín. pax" value={table.minCapacity} min={1} max={100} onChange={(v) => onChange({ minCapacity: v })} />
        <NumberField label="Máx. pax" value={table.maxCapacity} min={1} max={100} onChange={(v) => onChange({ maxCapacity: v })} />
      </div>
      <GeometryFields item={table} zone={zone} onChange={(p) => onChange(p as Partial<LayoutTable>)} />
      <div className="rounded-xl bg-[var(--bg-2)] p-3">
        <Toggle
          checked={table.onlineBookable}
          onChange={(v) => onChange({ onlineBookable: v })}
          label="Reservable online"
          description={
            table.onlineBookable
              ? "Se ofrece en el widget, el marketplace y los canales."
              : "Guardada para walk-in y teléfono: no se ofrece online."
          }
        />
      </div>
      {combinations.length > 0 && (
        <p className="text-xs text-[var(--muted)]">
          Forma parte de: {combinations.map((c) => c.name).join(", ")}
        </p>
      )}
      <ItemActions onDuplicate={onDuplicate} onDelete={onDelete} />
    </Panel>
  );
}

function ElementProperties({
  element,
  zone,
  onChange,
  onCommit,
  onDuplicate,
  onDelete,
}: {
  element: LayoutElement;
  zone: LayoutZone;
  onChange: (patch: Partial<LayoutElement>, transient?: boolean) => void;
  onCommit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <Panel title={ELEMENT_PRESETS[element.kind].label}>
      <p className="text-xs text-[var(--muted)]">Elemento decorativo: no se puede reservar.</p>
      <Field label="Tipo">
        {(props) => (
          <select
            {...props}
            value={element.kind}
            onChange={(e) => onChange({ kind: e.target.value as ElementKind })}
            className="flex h-9 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm"
          >
            {ELEMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {ELEMENT_PRESETS[k].label}
              </option>
            ))}
          </select>
        )}
      </Field>
      {(element.kind === "BAR" || element.kind === "DOOR" || element.kind === "LABEL") && (
        <Field label="Texto">
          {(props) => (
            <Input
              {...props}
              value={element.label ?? ""}
              maxLength={40}
              className="h-9"
              onChange={(e) => onChange({ label: e.target.value || null }, true)}
              onBlur={onCommit}
            />
          )}
        </Field>
      )}
      <GeometryFields item={element} zone={zone} onChange={(p) => onChange(p as Partial<LayoutElement>)} />
      <ItemActions onDuplicate={onDuplicate} onDelete={onDelete} />
    </Panel>
  );
}

function ZoneProperties({
  zone,
  onChange,
  onCommit,
  onDelete,
  canDelete,
}: {
  zone: LayoutZone;
  onChange: (patch: Partial<LayoutZone>, transient?: boolean) => void;
  onCommit: () => void;
  onDelete: () => void;
  canDelete: boolean;
}) {
  return (
    <Panel title="Zona">
      <Field label="Nombre">
        {(props) => (
          <Input
            {...props}
            value={zone.name}
            maxLength={40}
            className="h-9"
            onChange={(e) => onChange({ name: e.target.value }, true)}
            onBlur={onCommit}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Ancho del plano"
          value={zone.layoutWidth}
          min={MIN_CANVAS.width}
          max={MAX_CANVAS.width}
          suffix="px"
          onChange={(v) => onChange({ layoutWidth: v })}
        />
        <NumberField
          label="Alto del plano"
          value={zone.layoutHeight}
          min={MIN_CANVAS.height}
          max={MAX_CANVAS.height}
          suffix="px"
          onChange={(v) => onChange({ layoutHeight: v })}
        />
      </div>
      <Field label="Imagen de fondo (opcional)" hint="URL de un plano escaneado para calcar encima.">
        {(props) => (
          <Input
            {...props}
            value={zone.backgroundUrl ?? ""}
            placeholder="https://…"
            className="h-9"
            onChange={(e) => onChange({ backgroundUrl: e.target.value || null }, true)}
            onBlur={onCommit}
          />
        )}
      </Field>
      <p className="text-xs text-[var(--muted)]">
        Toca una mesa o elemento para editarlo. Para añadir, usa la barra de herramientas.
      </p>
      {canDelete && (
        <Button size="sm" variant="outline" className="hover:border-red-300 hover:text-red-700" onClick={onDelete}>
          <Trash2 className="h-4 w-4" /> Borrar zona
        </Button>
      )}
    </Panel>
  );
}
