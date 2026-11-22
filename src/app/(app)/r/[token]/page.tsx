import type { Metadata } from "next";
import { getReservationByToken } from "@/domain/communications/guest-link-service";
import {
  cancelReservationAction,
  reconfirmReservationAction,
} from "@/app/actions/reservation-link";
import { formatDate, formatTime } from "@/lib/utils";
import { STATUS_LABELS } from "@/lib/venue-context";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tu reserva",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ accion?: string; resultado?: string }>;
};

const ERRORS: Record<string, string> = {
  MALFORMED: "El enlace no es válido.",
  BAD_SIGNATURE: "El enlace no es válido.",
  EXPIRED: "Este enlace ha caducado.",
  NOT_FOUND: "No encontramos esta reserva.",
};

export default async function ReservationLinkPage({ params, searchParams }: Props) {
  const { token: rawToken } = await params;
  const { accion, resultado } = await searchParams;
  const token = decodeURIComponent(rawToken);

  const found = await getReservationByToken(token);

  if (!found.ok) {
    return (
      <Shell>
        <h1 className="text-xl font-semibold">Reserva no disponible</h1>
        <p className="mt-2 text-zinc-600">{ERRORS[found.error] ?? "Enlace no válido."}</p>
      </Shell>
    );
  }

  const { reservation, canReconfirm, canCancel } = found;
  const tz = reservation.venue.timezone;
  const color = /^#[0-9a-fA-F]{3,8}$/.test(reservation.venue.primaryColor)
    ? reservation.venue.primaryColor
    : "#1a1a2e";

  return (
    <Shell>
      <p className="text-sm font-medium" style={{ color }}>
        {reservation.venue.name}
      </p>
      <h1 className="mt-1 text-2xl font-semibold">
        Hola, {reservation.guest.firstName}
      </h1>

      {resultado === "reconfirmada" && (
        <Notice tone="ok">¡Gracias! Tu reserva ha quedado reconfirmada.</Notice>
      )}
      {resultado === "cancelada" && (
        <Notice tone="ok">Tu reserva ha sido cancelada. Te hemos enviado un email.</Notice>
      )}
      {resultado === "error" && (
        <Notice tone="error">
          No hemos podido completar la acción. Si lo necesitas, contacta con el local.
        </Notice>
      )}

      <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
        <dt className="text-zinc-500">Fecha</dt>
        <dd className="capitalize">{formatDate(reservation.dateTime, tz)}</dd>
        <dt className="text-zinc-500">Hora</dt>
        <dd>{formatTime(reservation.dateTime, tz)}</dd>
        <dt className="text-zinc-500">Personas</dt>
        <dd>{reservation.partySize}</dd>
        <dt className="text-zinc-500">Servicio</dt>
        <dd>{reservation.service.name}</dd>
        <dt className="text-zinc-500">Estado</dt>
        <dd>
          {STATUS_LABELS[reservation.status] ?? reservation.status}
          {reservation.reconfirmedAt && " · reconfirmada"}
        </dd>
        <dt className="text-zinc-500">Código</dt>
        <dd className="font-mono text-xs">{reservation.confirmationCode}</dd>
      </dl>

      <div className="mt-8 space-y-4">
        {canReconfirm && (
          <form
            action={reconfirmReservationAction}
            className={`rounded-lg border p-4 ${accion === "reconfirmar" ? "border-emerald-400 bg-emerald-50" : "border-zinc-200"}`}
          >
            <input type="hidden" name="token" value={token} />
            <p className="text-sm text-zinc-700">¿Vendrás a tu reserva? Confírmanos tu asistencia.</p>
            <button
              type="submit"
              className="mt-3 rounded-md px-4 py-2 text-sm font-medium text-white"
              style={{ background: color }}
            >
              Sí, reconfirmo mi reserva
            </button>
          </form>
        )}

        {canCancel ? (
          <form
            action={cancelReservationAction}
            className={`rounded-lg border p-4 ${accion === "cancelar" ? "border-red-300 bg-red-50" : "border-zinc-200"}`}
          >
            <input type="hidden" name="token" value={token} />
            <p className="text-sm text-zinc-700">
              ¿No puedes venir? Cancela la reserva para que otra persona pueda disfrutar de la mesa.
            </p>
            <button
              type="submit"
              className="mt-3 rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              Cancelar mi reserva
            </button>
          </form>
        ) : (
          ["GROUP_REQUESTED", "PENDING", "CONFIRMED"].includes(reservation.status) && (
            <p className="text-sm text-zinc-500">
              Para cambios o cancelaciones con menos de {reservation.venue.cancellationHours} h
              de antelación, contacta directamente con el local
              {reservation.venue.phone ? ` (${reservation.venue.phone})` : ""}.
            </p>
          )
        )}
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-10">
      <div className="mx-auto max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        {children}
      </div>
    </main>
  );
}

function Notice({ tone, children }: { tone: "ok" | "error"; children: React.ReactNode }) {
  return (
    <p
      className={`mt-4 rounded-md px-3 py-2 text-sm ${
        tone === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
      }`}
    >
      {children}
    </p>
  );
}
