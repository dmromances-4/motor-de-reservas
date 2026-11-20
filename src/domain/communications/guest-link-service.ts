import { prisma } from "@/lib/prisma";
import { updateReservation } from "@/domain/reservations/service";
import { safeSendReservationNotification } from "@/domain/notifications/service";
import { verifyReservationToken } from "./token";
import { canGuestCancel, canReconfirm } from "./rules";

/** Acciones del cliente desde el enlace firmado del email (/r/[token]). */

export async function getReservationByToken(token: string, now = new Date()) {
  const verified = verifyReservationToken(token, now);
  if (!verified.ok) return { ok: false as const, error: verified.error };

  const reservation = await prisma.reservation.findUnique({
    where: { id: verified.reservationId },
    include: { guest: true, service: true, venue: true },
  });
  if (!reservation) return { ok: false as const, error: "NOT_FOUND" as const };

  return {
    ok: true as const,
    reservation,
    canReconfirm: canReconfirm(reservation, now),
    canCancel: canGuestCancel(reservation, reservation.venue.cancellationHours, now),
  };
}

export type GuestLinkActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function reconfirmByToken(token: string): Promise<GuestLinkActionResult> {
  const now = new Date();
  const found = await getReservationByToken(token, now);
  if (!found.ok) return { ok: false, error: found.error };
  if (!found.canReconfirm) return { ok: false, error: "NOT_RECONFIRMABLE" };

  // updateMany con condición para que dos clics simultáneos no envíen dos emails.
  const { count } = await prisma.reservation.updateMany({
    where: { id: found.reservation.id, reconfirmedAt: null, status: "CONFIRMED" },
    data: { reconfirmedAt: now },
  });
  if (count === 0) return { ok: true };

  await prisma.reservationStatusHistory.create({
    data: {
      reservationId: found.reservation.id,
      fromStatus: found.reservation.status,
      toStatus: found.reservation.status,
      changedBy: "cliente (enlace email)",
      note: "Reserva reconfirmada por el cliente",
    },
  });
  await safeSendReservationNotification(found.reservation, "RECONFIRMED");
  return { ok: true };
}

export async function cancelByToken(token: string): Promise<GuestLinkActionResult> {
  const found = await getReservationByToken(token);
  if (!found.ok) return { ok: false, error: found.error };
  if (!found.canCancel) return { ok: false, error: "NOT_CANCELLABLE" };

  await updateReservation(
    found.reservation.id,
    found.reservation.venueId,
    { status: "CANCELLED" },
    "cliente (enlace email)",
  );
  return { ok: true };
}
