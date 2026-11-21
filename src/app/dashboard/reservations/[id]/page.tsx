import Link from "next/link";
import { CheckCheck } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireVenueAccess } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReservationActions } from "@/components/dashboard/reservation-actions";
import { formatDate, formatTime } from "@/lib/utils";
import { ServedBySelect } from "@/components/dashboard/served-by-select";
import { StatusPill, statusLabel } from "@/components/dashboard/status-legend";
import { effectiveStatus } from "@/domain/reservations/status";
import { EMAIL_TEMPLATE_DEFAULTS } from "@/domain/communications/catalog";
import { loadGuestAlerts } from "@/domain/crm/crm-service";
import { GuestAlertChips } from "@/components/dashboard/guests/guest-alerts";

type Props = { params: Promise<{ id: string }> };

const NOTIFICATION_LABELS: Record<string, string> = {
  ...Object.fromEntries(
    Object.values(EMAIL_TEMPLATE_DEFAULTS).map((d) => [d.type, d.label]),
  ),
  REMINDER_24H: "Recordatorio 24 h",
  REMINDER_2H: "Recordatorio 2 h",
  WAITLIST: "Lista de espera",
};

export default async function ReservationDetailPage({ params }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const reservation = await prisma.reservation.findUnique({
    where: { id },
    include: {
      guest: true,
      service: true,
      venue: true,
      statusHistory: { orderBy: { createdAt: "desc" } },
      tables: { include: { table: true } },
      servedBy: { select: { id: true, name: true } },
      notificationLogs: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  if (!reservation) notFound();

  try {
    await requireVenueAccess(reservation.venueId);
  } catch {
    notFound();
  }

  const staff = (
    await prisma.membership.findMany({
      where: { venueId: reservation.venueId },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" },
    })
  ).map((m) => ({ id: m.user.id, name: m.user.name }));
  const displayStatus = effectiveStatus(reservation);
  const guestAlerts =
    (
      await loadGuestAlerts(reservation.venueId, [
        { guestId: reservation.guestId, at: reservation.dateTime },
      ])
    ).get(reservation.guestId) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/dashboard/reservations"
            className="text-sm text-zinc-500 hover:text-zinc-900"
          >
            ← Volver a reservas
          </Link>
          <h2 className="mt-2 text-2xl font-bold">
            <Link href={`/dashboard/guests/${reservation.guestId}`} className="hover:underline">
              {reservation.guest.firstName} {reservation.guest.lastName ?? ""}
            </Link>
          </h2>
          <p className="text-zinc-500">
            {formatDate(reservation.dateTime, reservation.venue.timezone)}{" "}
            · {formatTime(reservation.dateTime, reservation.venue.timezone)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {reservation.reconfirmedAt && (
            <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
              <CheckCheck className="h-4 w-4" aria-hidden />
              Reconfirmada el{" "}
              {reservation.reconfirmedAt.toLocaleString("es-ES", {
                timeZone: reservation.venue.timezone,
              })}
            </span>
          )}
          <StatusPill status={displayStatus} />
        </div>
      </div>

      {guestAlerts.length > 0 && (
        <section
          aria-label="Avisos del cliente"
          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
        >
          <GuestAlertChips alerts={guestAlerts} />
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <ReservationActions
          reservationId={reservation.id}
          currentStatus={reservation.status}
        />
        <ServedBySelect
          reservationId={reservation.id}
          servedById={reservation.servedById}
          staff={staff}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Detalles</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <span className="text-zinc-500">Comensales:</span>{" "}
              {reservation.partySize}
            </p>
            <p>
              <span className="text-zinc-500">Servicio:</span>{" "}
              {reservation.service.name}
            </p>
            <p>
              <span className="text-zinc-500">Origen:</span> {reservation.source}
            </p>
            <p>
              <span className="text-zinc-500">Atendido por:</span>{" "}
              {reservation.servedBy?.name ?? "Sin asignar"}
            </p>
            {reservation.tables.length > 0 && (
              <p>
                <span className="text-zinc-500">Mesa:</span>{" "}
                {reservation.tables.map((t) => t.table.name).join(", ")}
              </p>
            )}
            <p>
              <span className="text-zinc-500">Código:</span>{" "}
              {reservation.confirmationCode}
            </p>
            {reservation.notes && (
              <p>
                <span className="text-zinc-500">Notas:</span> {reservation.notes}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Comensal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{reservation.guest.email}</p>
            <p>{reservation.guest.phone}</p>
            {reservation.guest.allergies && (
              <p className="text-amber-700">
                Alergias: {reservation.guest.allergies}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {reservation.notificationLogs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Emails al cliente</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {reservation.notificationLogs.map((n) => (
                <li key={n.id} className="flex justify-between border-b pb-2">
                  <span>
                    {NOTIFICATION_LABELS[n.type] ?? n.type}
                    <span
                      className={`ml-2 text-xs ${n.status === "FAILED" ? "text-red-600" : "text-zinc-500"}`}
                    >
                      {n.status === "SENT" ? "enviado" : n.status === "FAILED" ? "fallido" : "pendiente"}
                    </span>
                  </span>
                  <span className="text-zinc-500">
                    {(n.sentAt ?? n.createdAt).toLocaleString("es-ES")}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Historial</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {reservation.statusHistory.map((h) => (
              <li key={h.id} className="flex justify-between border-b pb-2">
                <span>
                  {h.fromStatus ? statusLabel(h.fromStatus) : "—"} →{" "}
                  {statusLabel(h.toStatus)}
                  {h.changedBy ? ` · ${h.changedBy}` : ""}
                  {h.note ? ` (${h.note})` : ""}
                </span>
                <span className="text-zinc-500">
                  {h.createdAt.toLocaleString("es-ES")}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
