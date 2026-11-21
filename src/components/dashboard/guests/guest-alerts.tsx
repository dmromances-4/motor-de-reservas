import {
  Accessibility,
  AlertTriangle,
  Baby,
  Cake,
  Crown,
  Heart,
  MapPin,
  Pin,
  Salad,
  ShieldAlert,
  UserX,
} from "lucide-react";
import type { GuestAlert, GuestAlertKind, GuestAlertLevel } from "@/domain/crm/preferences";
import { cn } from "@/lib/utils";

const LEVEL_CLASSES: Record<GuestAlertLevel, string> = {
  danger: "border-red-200 bg-red-50 text-red-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-[var(--line)] bg-[var(--bg-2)] text-[var(--text)]",
  vip: "border-violet-200 bg-violet-50 text-violet-800",
};

const ICONS: Record<GuestAlertKind, typeof AlertTriangle> = {
  allergy: ShieldAlert,
  intolerance: AlertTriangle,
  diet: Salad,
  accessibility: Accessibility,
  highChair: Baby,
  seating: MapPin,
  occasion: Heart,
  vip: Crown,
  birthday: Cake,
  anniversary: Heart,
  noShow: UserX,
  pinnedNote: Pin,
};

/**
 * Avisos del cliente para el equipo de sala (alergias, dieta, trona, VIP,
 * cumpleaños…). Se usa en la ficha, en la reserva y en la vista Host.
 */
export function GuestAlertChips({
  alerts,
  compact = false,
  max,
  className,
}: {
  alerts: GuestAlert[];
  compact?: boolean;
  /** Muestra como mucho N avisos y un "+N". */
  max?: number;
  className?: string;
}) {
  if (!alerts.length) return null;
  const visible = max ? alerts.slice(0, max) : alerts;
  const hidden = alerts.length - visible.length;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label="Avisos del cliente">
      {visible.map((a, i) => {
        const Icon = ICONS[a.kind];
        return (
          <li
            key={`${a.kind}-${i}`}
            className={cn(
              "inline-flex max-w-full items-center gap-1 rounded-full border font-medium",
              compact ? "px-2 py-0.5 text-[0.7rem]" : "px-2.5 py-1 text-xs",
              LEVEL_CLASSES[a.level],
            )}
            title={a.label}
          >
            <Icon className={compact ? "h-3 w-3 shrink-0" : "h-3.5 w-3.5 shrink-0"} aria-hidden />
            <span className="truncate">{a.label}</span>
          </li>
        );
      })}
      {hidden > 0 && (
        <li
          className={cn(
            "inline-flex items-center rounded-full border border-[var(--line)] text-[var(--muted)]",
            compact ? "px-2 py-0.5 text-[0.7rem]" : "px-2.5 py-1 text-xs",
          )}
          title={alerts.slice(visible.length).map((a) => a.label).join(" · ")}
        >
          +{hidden}
        </li>
      )}
    </ul>
  );
}
