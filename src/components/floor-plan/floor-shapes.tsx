"use client";

import { forwardRef } from "react";
import { DoorOpen, Leaf } from "lucide-react";
import {
  chairPositions,
  type LayoutElement,
  type LayoutTable,
} from "@/domain/floor-plan/layout";
import { cn } from "@/lib/utils";

/** Rejilla de fondo del lienzo (puntos), en px del plano. */
export function gridBackground(size: number) {
  return {
    backgroundImage: "radial-gradient(circle, var(--line-strong) 1px, transparent 1.2px)",
    backgroundSize: `${size}px ${size}px`,
  } as const;
}

export const BLOCKED_PATTERN =
  "repeating-linear-gradient(45deg, transparent 0 6px, rgba(113,113,122,0.18) 6px 12px)";

/**
 * Lienzo escalado: ocupa `layoutWidth*zoom` y dibuja dentro el plano a
 * escala con `transform`, así las coordenadas del plano no cambian.
 */
export const ScaledCanvas = forwardRef<
  HTMLDivElement,
  {
    layoutWidth: number;
    layoutHeight: number;
    zoom: number;
    grid?: number | null;
    backgroundUrl?: string | null;
    className?: string;
    children: React.ReactNode;
    onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
    label?: string;
  }
>(function ScaledCanvas(
  { layoutWidth, layoutHeight, zoom, grid, backgroundUrl, className, children, onPointerDown, label },
  ref,
) {
  return (
    <div
      className="relative shrink-0"
      style={{ width: layoutWidth * zoom, height: layoutHeight * zoom }}
    >
      <div
        ref={ref}
        role="group"
        aria-label={label}
        onPointerDown={onPointerDown}
        className={cn(
          "absolute left-0 top-0 origin-top-left rounded-2xl border border-[var(--line)] bg-[var(--surface)]",
          className,
        )}
        style={{
          width: layoutWidth,
          height: layoutHeight,
          transform: `scale(${zoom})`,
          ...(grid ? gridBackground(grid) : null),
          ...(backgroundUrl
            ? {
                backgroundImage: `url(${backgroundUrl})${grid ? `, ${gridBackground(grid).backgroundImage}` : ""}`,
                backgroundSize: `cover${grid ? `, ${grid}px ${grid}px` : ""}`,
              }
            : null),
        }}
      >
        {children}
      </div>
    </div>
  );
});

type TableGeometry = Pick<
  LayoutTable,
  "posX" | "posY" | "width" | "height" | "rotation" | "shape" | "maxCapacity"
>;

/**
 * Mesa con sus sillas. El contenido (nombre, cliente…) se contra-gira para
 * que se lea siempre derecho aunque la mesa esté girada.
 */
export function TableShape({
  table,
  surfaceClassName,
  surfaceStyle,
  className,
  children,
  overlay,
  chairClassName,
  ...rest
}: {
  table: TableGeometry;
  surfaceClassName?: string;
  surfaceStyle?: React.CSSProperties;
  className?: string;
  chairClassName?: string;
  children?: React.ReactNode;
  /** Se pinta encima sin contra-girar (asas del editor). */
  overlay?: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLDivElement>, "children">) {
  const chairs = chairPositions(table.shape, table.width, table.height, table.maxCapacity);
  return (
    <div
      {...rest}
      className={cn("absolute", className)}
      style={{
        left: table.posX,
        top: table.posY,
        width: table.width,
        height: table.height,
        transform: table.rotation ? `rotate(${table.rotation}deg)` : undefined,
        ...rest.style,
      }}
    >
      {chairs.map((c, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "absolute h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-[4px] bg-[var(--line-strong)]",
            chairClassName,
          )}
          style={{ left: c.x, top: c.y }}
        />
      ))}
      <div
        className={cn(
          "absolute inset-0 border-2 transition-colors",
          table.shape === "round" || table.shape === "bar" ? "rounded-full" : "rounded-xl",
          surfaceClassName,
        )}
        style={surfaceStyle}
      />
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center overflow-hidden px-1 text-center leading-tight"
        style={{ transform: table.rotation ? `rotate(${-table.rotation}deg)` : undefined }}
      >
        {children}
      </div>
      {overlay}
    </div>
  );
}

const ELEMENT_STYLES: Record<LayoutElement["kind"], string> = {
  WALL: "bg-[var(--ink-soft)] rounded-[3px]",
  BAR: "bg-amber-100 border-2 border-amber-700/40 rounded-lg text-amber-900",
  DOOR: "border-2 border-dashed border-[var(--teal-deep)] bg-[var(--teal-soft)]/60 rounded-md text-[var(--teal-deep)]",
  COLUMN: "bg-zinc-400 rounded-[4px]",
  PLANT: "bg-emerald-100 border-2 border-emerald-500/70 rounded-full text-emerald-700",
  LABEL: "text-[var(--muted)]",
};

/** Elemento decorativo (no reservable): pared, barra, puerta, columna… */
export function FloorElementShape({
  element,
  className,
  overlay,
  ...rest
}: {
  element: Pick<LayoutElement, "kind" | "label" | "posX" | "posY" | "width" | "height" | "rotation">;
  className?: string;
  overlay?: React.ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  const small = Math.min(element.width, element.height) < 22;
  return (
    <div
      {...rest}
      className={cn("absolute", className)}
      style={{
        left: element.posX,
        top: element.posY,
        width: element.width,
        height: element.height,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        ...rest.style,
      }}
    >
      <div
        className={cn(
          "absolute inset-0 flex items-center justify-center overflow-hidden text-[11px] font-semibold uppercase tracking-wide",
          ELEMENT_STYLES[element.kind],
        )}
      >
        {element.kind === "PLANT" && <Leaf className="h-1/2 w-1/2" aria-hidden />}
        {element.kind === "DOOR" && !small && <DoorOpen className="mr-1 h-3.5 w-3.5 shrink-0" aria-hidden />}
        {element.label && element.kind !== "PLANT" && element.kind !== "COLUMN" && element.kind !== "WALL" && !small && (
          <span className="truncate px-1">{element.label}</span>
        )}
      </div>
      {overlay}
    </div>
  );
}

/** Calcula el zoom que hace caber el plano en el ancho del contenedor. */
export function computeFit(container: HTMLElement | null, layoutWidth: number, max = 1.4) {
  if (!container) return 1;
  // Margen para el borde del lienzo y una posible barra de desplazamiento.
  const width = container.clientWidth - 6;
  if (width <= 0) return 1;
  return Math.max(0.25, Math.min(max, Math.floor((width / layoutWidth) * 100) / 100));
}
