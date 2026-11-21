"use client";

import { useMemo, useState } from "react";
import { HostFloorMap } from "@/components/dashboard/host-floor-map";
import { ServedBySelect, type StaffOption } from "@/components/dashboard/served-by-select";
import {
  StatusLegend,
  StatusPill,
  statusColors,
} from "@/components/dashboard/status-legend";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ServiceOccupancy } from "@/domain/reservations/occupancy";
import type { LiveFloor } from "@/domain/floor-plan/floor-plan-service";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { GuestAlertChips } from "@/components/dashboard/guests/guest-alerts";
import type { GuestAlert } from "@/domain/crm/preferences";

type ReservationRow = {
  id: string;
  partySize: number;
  guestName: string;
  /** Ficha del cliente y avisos de preferencias/alergias (CRM). */
  guestId?: string;
  guestAlerts?: GuestAlert[];
  serviceId: string;
  serviceName: string;
  timeLabel: string;
  /** Estado guardado. */
  status: string;
  /** Estado mostrado (incluye "tarde" calculado). */
  displayStatus: string;
  servedById: string | null;
  tableNames: string[];
  actions: React.ReactNode;
};

function ratio(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}

function OccupancyHeader({
  occupancy,
  selected,
  onSelect,
}: {
  occupancy: ServiceOccupancy[];
  selected: string | null;
  onSelect: (serviceId: string | null) => void;
}) {
  if (occupancy.length === 0) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {occupancy.map((o) => {
        const active = selected === o.serviceId;
        const pct = ratio(o.reservedPax, o.capacity);
        return (
          <button
            key={o.serviceId}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(active ? null : o.serviceId)}
            className={cn(
              "rounded-xl border p-4 text-left transition-colors",
              active
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-200 bg-white hover:border-zinc-400",
            )}
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-semibold">{o.serviceName}</p>
              <p className={cn("text-xs", active ? "text-zinc-300" : "text-zinc-500")}>
                {o.reservationCount} reservas
              </p>
            </div>
            <div className="mt-2 flex gap-6 text-sm">
              <p>
                <span className="text-lg font-bold">{o.reservedPax}</span>
                <span className={active ? "text-zinc-300" : "text-zinc-500"}>
                  /{o.capacity} pax
                </span>
              </p>
              {o.totalTables > 0 && (
                <p>
                  <span className="text-lg font-bold">{o.occupiedTables}</span>
                  <span className={active ? "text-zinc-300" : "text-zinc-500"}>
                    /{o.totalTables} mesas
                  </span>
                </p>
              )}
              {o.inHousePax > 0 && (
                <p className={active ? "text-zinc-300" : "text-zinc-500"}>
                  {o.inHousePax} en sala
                </p>
              )}
            </div>
            <div
              className={cn(
                "mt-3 h-1.5 overflow-hidden rounded-full",
                active ? "bg-zinc-700" : "bg-zinc-100",
              )}
            >
              <div
                className={cn(
                  "h-full rounded-full",
                  pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function HostViewTabs({
  venueId,
  venueSlug,
  reservations,
  occupancy = [],
  staff = [],
  liveFloor,
  canEditFloor = false,
}: {
  venueId: string;
  venueSlug: string;
  reservations: ReservationRow[];
  occupancy?: ServiceOccupancy[];
  staff?: StaffOption[];
  /** Foto inicial del mapa en vivo (se refresca sola en el cliente). */
  liveFloor: LiveFloor | null;
  canEditFloor?: boolean;
}) {
  const [tab, setTab] = useState<"timeline" | "map">("timeline");
  const [serviceFilter, setServiceFilter] = useState<string | null>(null);

  const visible = useMemo(
    () =>
      serviceFilter
        ? reservations.filter((r) => r.serviceId === serviceFilter)
        : reservations,
    [reservations, serviceFilter],
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of visible) c[r.displayStatus] = (c[r.displayStatus] ?? 0) + 1;
    return c;
  }, [visible]);

  const filterName = occupancy.find((o) => o.serviceId === serviceFilter)?.serviceName;

  return (
    <div className="space-y-4">
      <OccupancyHeader
        occupancy={occupancy}
        selected={serviceFilter}
        onSelect={setServiceFilter}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("timeline")}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === "timeline"
                ? "bg-zinc-900 text-white"
                : "bg-zinc-100 text-zinc-600"
            }`}
          >
            Timeline
          </button>
          <button
            type="button"
            onClick={() => setTab("map")}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === "map" ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600"
            }`}
          >
            Mapa
          </button>
        </div>
        {serviceFilter && (
          <button
            type="button"
            onClick={() => setServiceFilter(null)}
            className="text-sm text-zinc-500 underline hover:text-zinc-900"
          >
            Filtrando por {filterName} · ver todos
          </button>
        )}
      </div>

      <StatusLegend counts={counts} />

      {tab === "map" ? (
        liveFloor ? (
          <HostFloorMap
            venueId={venueId}
            venueSlug={venueSlug}
            initial={liveFloor}
            canEdit={canEditFloor}
          />
        ) : (
          <p className="text-sm text-[var(--muted)]">No se ha podido cargar el plano.</p>
        )
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Timeline del día</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {visible.length === 0 ? (
              <p className="text-sm text-zinc-500">Sin reservas.</p>
            ) : (
              visible.map((r) => (
                <div
                  key={r.id}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-l-4 p-4",
                    statusColors(r.displayStatus).card,
                  )}
                >
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {r.timeLabel} —{" "}
                      {r.guestId ? (
                        <Link href={`/dashboard/guests/${r.guestId}`} className="hover:underline">
                          {r.guestName}
                        </Link>
                      ) : (
                        r.guestName
                      )}
                    </p>
                    {r.guestAlerts && r.guestAlerts.length > 0 && (
                      <GuestAlertChips alerts={r.guestAlerts} compact max={4} />
                    )}
                    <p className="text-sm text-zinc-500">
                      {r.partySize} pax · {r.serviceName}
                      {r.tableNames.length > 0 && ` · Mesa ${r.tableNames.join(", ")}`}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <StatusPill status={r.displayStatus} />
                      {r.displayStatus !== r.status && (
                        <span className="text-xs text-zinc-500">
                          (sin marcar: pasada la hora)
                        </span>
                      )}
                      <ServedBySelect
                        reservationId={r.id}
                        servedById={r.servedById}
                        staff={staff}
                        compact
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">{r.actions}</div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
