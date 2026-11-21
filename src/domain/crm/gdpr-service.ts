import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  ANONYMIZED_RECIPIENT,
  ANONYMIZED_RESERVATION_DATA,
  anonymizedGuestData,
  EXPORT_FORMAT_VERSION,
  exportFileName,
  toJsonable,
} from "./gdpr";
import { parsePreferences } from "./preferences";
import { GuestError } from "./guest-service";

/**
 * Derecho de acceso: todos los datos personales del cliente en el local en
 * un JSON legible. Deja constancia en el historial de la ficha.
 */
export async function exportGuestData(venueId: string, guestId: string, actorName?: string | null) {
  const guest = await prisma.guest.findFirst({
    where: { id: guestId, venueId },
    include: {
      venue: { select: { name: true } },
      tagAssignments: { include: { tag: { select: { name: true } } } },
      guestNotes: { orderBy: { createdAt: "asc" }, select: { body: true, createdAt: true } },
      reservations: {
        orderBy: { dateTime: "asc" },
        select: {
          id: true,
          confirmationCode: true,
          dateTime: true,
          partySize: true,
          status: true,
          source: true,
          notes: true,
          allergies: true,
          createdAt: true,
          service: { select: { name: true } },
          review: { select: { rating: true, comment: true, createdAt: true } },
        },
      },
      campaignDeliveries: {
        orderBy: { createdAt: "asc" },
        select: {
          channel: true,
          recipient: true,
          status: true,
          sentAt: true,
          createdAt: true,
          campaign: { select: { name: true } },
        },
      },
      events: { orderBy: { createdAt: "asc" }, select: { type: true, data: true, createdAt: true } },
    },
  });
  if (!guest) throw new GuestError("Cliente no encontrado");

  const reservationIds = guest.reservations.map((r) => r.id);
  const notifications = reservationIds.length
    ? await prisma.notificationLog.findMany({
        where: { venueId, reservationId: { in: reservationIds } },
        orderBy: { createdAt: "asc" },
        select: { type: true, recipient: true, status: true, sentAt: true, createdAt: true },
      })
    : [];

  const now = new Date();
  const payload = toJsonable({
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: now,
    controller: guest.venue.name,
    guest: {
      firstName: guest.firstName,
      lastName: guest.lastName,
      email: guest.email,
      phone: guest.phone,
      company: guest.company,
      preferredLanguage: guest.preferredLanguage,
      birthday: guest.birthday ? guest.birthday.toISOString().slice(0, 10) : null,
      anniversary: guest.anniversary ? guest.anniversary.toISOString().slice(0, 10) : null,
      allergies: guest.allergies,
      preferences: parsePreferences(guest.preferences),
      notes: guest.notes,
      createdAt: guest.createdAt,
      anonymizedAt: guest.anonymizedAt,
    },
    consent: {
      email: guest.marketingEmail,
      sms: guest.marketingSms,
      whatsapp: guest.marketingWhatsapp,
      lastChangeAt: guest.marketingConsentAt,
      lastChangeSource: guest.marketingConsentSource,
    },
    statistics: {
      visits: guest.visitCount,
      noShows: guest.noShowCount,
      lastVisitAt: guest.lastVisitAt,
      lifetimeSpendEuros: guest.lifetimeSpendCents / 100,
    },
    tags: guest.tagAssignments.map((a) => a.tag.name),
    internalNotes: guest.guestNotes,
    reservations: guest.reservations.map(({ service, ...r }) => ({
      ...r,
      id: undefined,
      service: service?.name ?? null,
    })),
    communications: notifications,
    campaigns: guest.campaignDeliveries.map(({ campaign, ...d }) => ({ ...d, campaign: campaign.name })),
    history: guest.events,
  });

  await prisma.guestEvent.create({
    data: { guestId, type: "DATA_EXPORTED", actorName: actorName ?? null },
  });
  return { fileName: exportFileName(guest, now), json: JSON.stringify(payload, null, 2) };
}

/**
 * Derecho al olvido: borra los datos personales (ficha, notas, preferencias,
 * notas y alergias de sus reservas, destinatarios de emails y campañas,
 * identidades de canal, conversaciones del agente) y conserva el registro anónimo con sus contadores para
 * que las estadísticas del local no cambien.
 */
export async function anonymizeGuest(venueId: string, guestId: string, actorName?: string | null) {
  const guest = await prisma.guest.findFirst({ where: { id: guestId, venueId } });
  if (!guest) throw new GuestError("Cliente no encontrado");
  if (guest.anonymizedAt) throw new GuestError("El cliente ya está anonimizado");
  const now = new Date();
  const reservationIds = (
    await prisma.reservation.findMany({ where: { guestId }, select: { id: true } })
  ).map((r) => r.id);

  await prisma.$transaction([
    prisma.guest.update({
      where: { id: guestId },
      data: {
        ...anonymizedGuestData(guestId, now),
        preferences: anonymizedGuestData(guestId, now).preferences as Prisma.InputJsonValue,
      },
    }),
    prisma.guestNote.deleteMany({ where: { guestId } }),
    // Se conservan solo las etiquetas automáticas (estadísticas); las manuales pueden ser personales.
    prisma.guestTagAssignment.deleteMany({ where: { guestId, source: "MANUAL" } }),
    prisma.guestEvent.deleteMany({ where: { guestId } }),
    prisma.guestDuplicateDismissal.deleteMany({
      where: { OR: [{ guestAId: guestId }, { guestBId: guestId }] },
    }),
    prisma.reservation.updateMany({ where: { guestId }, data: { ...ANONYMIZED_RESERVATION_DATA } }),
    prisma.notificationLog.updateMany({
      where: { venueId, reservationId: { in: reservationIds } },
      data: { recipient: ANONYMIZED_RECIPIENT },
    }),
    prisma.campaignDelivery.updateMany({ where: { guestId }, data: { recipient: ANONYMIZED_RECIPIENT } }),
    prisma.channelIdentity.deleteMany({ where: { guestId } }),
    // Conversaciones del agente IA: contienen mensajes del cliente.
    prisma.agentConversation.deleteMany({ where: { guestId } }),
    prisma.guestEvent.create({ data: { guestId, type: "ANONYMIZED", actorName: actorName ?? null } }),
  ]);
}
