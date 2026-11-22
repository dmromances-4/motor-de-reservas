import Link from "next/link";
import { CheckCheck, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatTime } from "@/lib/utils";
import { STATUS_LABELS, statusBadgeVariant } from "@/lib/venue-context";
import { NoVenue } from "@/components/dashboard/no-venue";
import { reservationsDayRange } from "@/domain/reservations/day-range";

type Props = { searchParams: Promise<{ date?: string; view?: string }> };

const SOURCE_LABELS: Record<string, string> = {
  WIDGET: "Widget web",
  MARKETPLACE: "Marketplace",
  PHONE: "Teléfono",
  WALK_IN: "Walk-in",
};

/** Reservas creadas en las últimas horas: "recién entradas". */
const RECENT_HOURS = 48;

export default async function ReservationsPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const venueId = await getActiveVenueId();
  if (!venueId) {
    return <NoVenue />;
  }

  const { date, view } = await searchParams;
  const upcoming = view === "upcoming";

  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
  });
  const tz = venue?.timezone ?? "Europe/Madrid";

  const now = new Date();
  // "Hoy" y el rango del día en la zona del local, no en la del servidor.
  const { selectedDate, isToday, start, end } = reservationsDayRange({ date, now, timezone: tz });
  const [reservations, recent] = await Promise.all([
    prisma.reservation.findMany({
      where: {
        venueId,
        dateTime: upcoming ? { gte: now } : { gte: start, lt: end },
      },
      include: { guest: true, service: true },
      orderBy: { dateTime: "asc" },
      take: upcoming ? 200 : undefined,
    }),
    prisma.reservation.findMany({
      where: { venueId, createdAt: { gte: new Date(now.getTime() - RECENT_HOURS * 3600_000) } },
      include: { guest: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  const dayKey = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: tz });
  const byDay = new Map<string, typeof reservations>();
  for (const r of reservations) {
    const k = dayKey(r.dateTime);
    byDay.set(k, [...(byDay.get(k) ?? []), r]);
  }
  const tabCls = (active: boolean) =>
    `inline-flex h-10 items-center rounded-md px-4 text-sm font-medium ${
      active ? "bg-zinc-900 text-white" : "border border-zinc-300 text-zinc-700 hover:bg-zinc-50"
    }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Reservas</h2>
          <p className="text-zinc-500">
            {upcoming ? "Todas las próximas reservas" : formatDate(start, tz)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/dashboard/reservations" className={tabCls(!upcoming && isToday)}>
            Hoy
          </Link>
          <Link href="/dashboard/reservations?view=upcoming" className={tabCls(upcoming)}>
            Próximas
          </Link>
        <form method="get" className="flex items-center gap-2">
          <input
            type="date"
            name="date"
            defaultValue={selectedDate}
            className="h-10 rounded-md border border-zinc-300 px-3 text-sm"
          />
          <button
            type="submit"
            className="h-10 rounded-md bg-zinc-900 px-4 text-sm text-white"
          >
            Filtrar
          </button>
        </form>
        </div>
      </div>

      {recent.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" aria-hidden />
              Recién entradas
              <span className="text-sm font-normal text-zinc-500">· últimas {RECENT_HOURS} h, para cualquier fecha</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-zinc-100">
              {recent.map((r) => (
                <Link
                  key={r.id}
                  href={`/dashboard/reservations/${r.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-zinc-50"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {r.guest.firstName} {r.guest.lastName ?? ""}
                      <span className="ml-2 text-sm font-normal text-zinc-500">
                        {r.partySize} pax · {SOURCE_LABELS[r.source] ?? r.source}
                      </span>
                    </p>
                    <p className="text-sm text-zinc-500">
                      Para el <span className="font-medium text-zinc-700">{formatDate(r.dateTime, tz)}</span> a las{" "}
                      {formatTime(r.dateTime, tz)} · entró{" "}
                      {r.createdAt.toLocaleString("es-ES", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                  <Badge variant={statusBadgeVariant(r.status)}>{STATUS_LABELS[r.status] ?? r.status}</Badge>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            {reservations.length} reservas{upcoming ? " próximas" : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {reservations.length === 0 ? (
            <p className="text-sm text-zinc-500">
              {upcoming ? "No hay reservas próximas." : "No hay reservas este día."}{" "}
              {!upcoming && (
                <Link href="/dashboard/reservations?view=upcoming" className="font-medium text-zinc-900 underline">
                  Ver todas las próximas
                </Link>
              )}
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {[...byDay.entries()].flatMap(([day, list]) => [
                upcoming ? (
                  <p key={`h-${day}`} className="bg-zinc-50 px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    {formatDate(list[0].dateTime, tz)} · {list.length} reservas · {list.reduce((n, x) => n + x.partySize, 0)} pax
                  </p>
                ) : null,
                ...list.map((r) => (
                <Link
                  key={r.id}
                  href={`/dashboard/reservations/${r.id}`}
                  className="flex items-center justify-between py-4 hover:bg-zinc-50"
                >
                  <div>
                    <p className="font-medium">
                      {r.guest.firstName} {r.guest.lastName ?? ""}
                    </p>
                    <p className="text-sm text-zinc-500">
                      {formatTime(r.dateTime, tz)} ·{" "}
                      {r.partySize} pax · {r.service.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.reconfirmedAt && (
                      <span
                        className="inline-flex items-center gap-1 text-xs text-emerald-700"
                        title={`Reconfirmada por el cliente el ${r.reconfirmedAt.toLocaleString("es-ES", { timeZone: tz })}`}
                      >
                        <CheckCheck className="h-4 w-4" aria-hidden />
                        Reconfirmada
                      </span>
                    )}
                    <Badge variant={statusBadgeVariant(r.status)}>
                      {STATUS_LABELS[r.status] ?? r.status}
                    </Badge>
                  </div>
                </Link>
                )),
              ])}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
