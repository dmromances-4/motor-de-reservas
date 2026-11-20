import {
  LEGEND_STATUSES,
  STATUS_COLORS,
  STATUS_LABELS,
  type ReservationStatusValue,
} from "@/domain/reservations/status";
import { cn } from "@/lib/utils";

export function statusColors(status: string) {
  return (
    STATUS_COLORS[status as ReservationStatusValue] ?? STATUS_COLORS.COMPLETED
  );
}

export function statusLabel(status: string) {
  return STATUS_LABELS[status as ReservationStatusValue] ?? status;
}

/** Píldora de estado con el color de la leyenda. */
export function StatusPill({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        statusColors(status).badge,
        className,
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", statusColors(status).dot)} />
      {statusLabel(status)}
    </span>
  );
}

/** Leyenda de colores de estados para timeline y mapa. */
export function StatusLegend({
  counts,
}: {
  counts?: Partial<Record<string, number>>;
}) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600">
      {LEGEND_STATUSES.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className={cn("h-2.5 w-2.5 rounded-full", STATUS_COLORS[s].dot)} />
          {STATUS_LABELS[s]}
          {counts?.[s] ? (
            <span className="font-semibold text-zinc-900">{counts[s]}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
