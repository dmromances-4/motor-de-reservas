import { redirect } from "next/navigation";
import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { Card, CardContent } from "@/components/ui/card";
import { ReservationActions } from "@/components/dashboard/reservation-actions";
import { HostViewTabs } from "@/components/dashboard/host-view-tabs";
import { formatTime } from "@/lib/utils";
import { NoVenue } from "@/components/dashboard/no-venue";
import { getDayBounds } from "@/domain/availability/engine";
import { effectiveStatus } from "@/domain/reservations/status";
import { computeServiceOccupancy } from "@/domain/reservations/occupancy";
import { getLiveFloor } from "@/domain/floor-plan/floor-plan-service";
import { getSettingsAccess } from "@/lib/settings-access";
import { loadGuestAlerts } from "@/domain/crm/crm-service";

export default async function HostPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const venueId = await getActiveVenueId();
  if (!venueId) {
    return <NoVenue />;
  }

  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    include: {
      services: {
        where: { isActive: true },
        include: { schedules: true },
        orderBy: { sortOrder: "asc" },
      },
      zones: { include: { tables: true } },
      memberships: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!venue) return <NoVenue />;

  const tz = venue.timezone;
  const now = new Date();
  const today = formatInTimeZone(now, tz, "yyyy-MM-dd");
  const dayOfWeek = toZonedTime(now, tz).getDay();
  const { start, end } = getDayBounds(today, tz);

  const reservations = await prisma.reservation.findMany({
    where: {
      venueId,
      dateTime: { gte: start, lt: end },
      status: { notIn: ["CANCELLED"] },
    },
    include: {
      guest: true,
      service: true,
      tables: { include: { table: { select: { id: true, name: true } } } },
    },
    orderBy: { dateTime: "asc" },
  });

  const [liveFloor, access, guestAlerts] = await Promise.all([
    getLiveFloor(venueId, { now }),
    getSettingsAccess(venueId),
    loadGuestAlerts(
      venueId,
      reservations.map((r) => ({ guestId: r.guestId, at: r.dateTime })),
    ),
  ]);

  const tables = venue.zones.flatMap((z) => z.tables);
  const occupancy = computeServiceOccupancy({
    services: venue.services.map((s) => ({
      id: s.id,
      name: s.name,
      sortOrder: s.sortOrder,
      openToday: s.schedules.some((d) => d.dayOfWeek === dayOfWeek && d.isActive),
    })),
    reservations: reservations.map((r) => ({
      serviceId: r.serviceId,
      partySize: r.partySize,
      status: r.status,
      tableIds: r.tables.map((t) => t.tableId),
    })),
    capacityMode: venue.capacityMode,
    totalCapacity: venue.totalCapacity,
    tables: tables.map((t) => ({
      id: t.id,
      maxCapacity: t.maxCapacity,
      status: t.status,
    })),
  });

  const staff = venue.memberships.map((m) => ({
    id: m.user.id,
    name: m.user.name,
  }));

  const byHour = new Map<string, { covers: number; count: number }>();
  for (const r of reservations) {
    if (r.status === "NO_SHOW") continue;
    const hour = formatTime(r.dateTime, tz).slice(0, 2);
    const entry = byHour.get(hour) ?? { covers: 0, count: 0 };
    entry.covers += r.partySize;
    entry.count += 1;
    byHour.set(hour, entry);
  }

  const reservationRows = reservations.map((r) => ({
    id: r.id,
    partySize: r.partySize,
    guestName: `${r.guest.firstName} ${r.guest.lastName ?? ""}`.trim(),
    guestId: r.guestId,
    guestAlerts: guestAlerts.get(r.guestId) ?? [],
    serviceId: r.serviceId,
    serviceName: r.service.name,
    timeLabel: formatTime(r.dateTime, tz),
    status: r.status,
    displayStatus: effectiveStatus(r, now),
    servedById: r.servedById,
    tableNames: r.tables.map((t) => t.table.name),
    actions: (
      <ReservationActions reservationId={r.id} currentStatus={r.status} />
    ),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Host View</h2>
        <p className="text-zinc-500">Servicio de hoy</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {Array.from(byHour.entries()).map(([hour, stats]) => (
          <Card key={hour}>
            <CardContent className="pt-6">
              <p className="text-2xl font-bold">{hour}:00</p>
              <p className="text-sm text-zinc-500">
                {stats.covers} cubiertos · {stats.count} reservas
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <HostViewTabs
        venueId={venueId}
        venueSlug={venue.slug}
        reservations={reservationRows}
        occupancy={occupancy}
        staff={staff}
        liveFloor={liveFloor}
        canEditFloor={access.canEdit}
      />
    </div>
  );
}
