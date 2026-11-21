import { addMinutes } from "date-fns";
import { prisma } from "@/lib/prisma";
import {
  buildAvailabilityInput,
} from "@/domain/availability/fetch-context";
import {
  calculateSlots,
  validateSlotAvailable,
} from "@/domain/availability/engine";
import { safeSendReservationNotification } from "@/domain/notifications/service";
import {
  DEFAULT_COMMUNICATION_SETTINGS,
  notificationsForUpdate,
  resolveInitialStatus,
} from "@/domain/communications/rules";
import {
  awardLoyaltyPoints,
  getPlatformDiscountBps,
} from "@/domain/marketplace/loyalty-service";
import { validatePromo } from "@/domain/marketing/promo-service";
import { pushIfCompleted } from "@/domain/pos/pos-service";
import {
  ACTIVE_RESERVATION_STATUSES,
  canTransition,
  isVisitFinished,
} from "@/domain/reservations/status";
import { queueReservationPush } from "@/domain/push/service";
import {
  channelForSource,
  resolveDurationMinutes,
  parseDurationRules,
  type BookingChannel,
} from "@/domain/availability/rules";
import { resolveGuarantee } from "@/domain/payments/guarantee";
import type {
  PaymentStatus,
  ReservationSource,
  ReservationStatus,
} from "@/generated/prisma/client";

type CreateReservationData = {
  slug: string;
  serviceId: string;
  dateTime: string;
  partySize: number;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  notes?: string;
  allergies?: string;
  occasion?: string;
  source?: ReservationSource;
  /** Opt-in explícito de comunicaciones comerciales (nunca revoca uno previo). */
  marketingEmail?: boolean;
  marketingPhone?: boolean;
  dinerUserId?: string;
  depositAmountCents?: number;
  depositStatus?: PaymentStatus;
  stripeCheckoutSessionId?: string;
  stripePaymentIntentId?: string;
  /** Garantía con tarjeta (Stripe SetupIntent). */
  stripeCustomerId?: string;
  stripePaymentMethodId?: string;
  commissionAmountCents?: number;
  promoCode?: string;
  tableIds?: string[];
  /**
   * Usuario del equipo que crea la reserva desde el dashboard (teléfono,
   * walk-in). Si se indica, no se envía push de "nueva reserva".
   */
  createdByStaffUserId?: string;
  /** false = no enviar email al cliente (p. ej. reservas importadas de otras plataformas). */
  notify?: boolean;
};

export async function getAvailabilityBySlug(params: {
  slug: string;
  date: string;
  partySize: number;
  serviceId?: string;
  channel?: BookingChannel;
  /** Devuelve los huecos de todos los servicios activos (si no hay serviceId). */
  allServices?: boolean;
}) {
  const venue = await prisma.venue.findUnique({
    where: { slug: params.slug },
    include: { services: { where: { isActive: true } } },
  });

  if (!venue) return null;

  // Sin servicio concreto (widget): horas de todos los servicios del día,
  // ordenadas; cada hueco lleva su serviceId.
  if (params.allServices && !params.serviceId) {
    const perService = await Promise.all(
      venue.services.map(async (s) => {
        const input = await buildAvailabilityInput({
          venueId: venue.id,
          date: params.date,
          partySize: params.partySize,
          serviceId: s.id,
          channel: params.channel ?? "online",
        });
        return input && input.service.id === s.id ? calculateSlots(input) : [];
      }),
    );
    const seen = new Set<string>();
    const slots = perService
      .flat()
      .sort((a, b) => a.dateTime.localeCompare(b.dateTime))
      .filter((slot) => {
        const key = `${slot.serviceId}|${slot.dateTime}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    return { venue, slots, services: venue.services };
  }

  const input = await buildAvailabilityInput({
    venueId: venue.id,
    date: params.date,
    partySize: params.partySize,
    serviceId: params.serviceId,
    channel: params.channel ?? "online",
  });

  if (!input) return { venue, slots: [], services: venue.services };

  const slots = calculateSlots(input);
  return { venue, slots, services: venue.services };
}

/**
 * Comprueba (sin reservar) que un slot sigue libre para el canal online. Lo usa
 * el flujo de pago con garantía antes de mandar al cliente a Stripe.
 */
export async function assertSlotBookable(params: {
  venueId: string;
  serviceId: string;
  dateTime: string;
  partySize: number;
}) {
  const input = await buildAvailabilityInput({
    venueId: params.venueId,
    date: params.dateTime.slice(0, 10),
    partySize: params.partySize,
    serviceId: params.serviceId,
    channel: "online",
  });
  if (!input || !validateSlotAvailable(input, params.dateTime)) {
    throw new Error("SLOT_UNAVAILABLE");
  }
}

export async function createMarketplaceReservation(
  data: CreateReservationData,
) {
  return createReservation({ ...data, source: "MARKETPLACE" });
}

export async function createReservation(data: CreateReservationData) {
  const venue = await prisma.venue.findUnique({
    where: { slug: data.slug },
  });
  if (!venue) throw new Error("VENUE_NOT_FOUND");

  const service = await prisma.service.findFirst({
    where: { id: data.serviceId, venueId: venue.id, isActive: true },
  });
  if (!service) throw new Error("SERVICE_NOT_FOUND");

  const source = data.source ?? "WIDGET";
  const channel = channelForSource(source);

  // Garantía online (tarjeta o depósito): el widget pasa antes por Stripe; una
  // reserva online que la necesita y llega sin ella se rechaza.
  // El marketplace con depósito propio pagado también cuenta como garantía.
  if (source === "WIDGET" || source === "MARKETPLACE") {
    const guarantee = resolveGuarantee(venue, data.partySize, data.dateTime.slice(0, 10));
    if (
      guarantee.required &&
      data.depositStatus !== "PAID" &&
      !(guarantee.mode === "CARD" && data.stripePaymentMethodId)
    ) {
      throw new Error("GUARANTEE_REQUIRED");
    }
  }

  if (source === "WIDGET" && !data.phone?.trim()) {
    const widget = await prisma.venueWidgetSettings.findUnique({
      where: { venueId: venue.id },
      select: { phoneRequired: true },
    });
    if (widget?.phoneRequired) throw new Error("PHONE_REQUIRED");
  }

  const durationMinutes = resolveDurationMinutes(
    parseDurationRules(venue.durationRules),
    data.partySize,
    service.durationMinutes,
  );

  const commsSettings = await prisma.venueCommunicationSettings.findUnique({
    where: { venueId: venue.id },
  });
  const initial = resolveInitialStatus({
    source: data.source ?? "WIDGET",
    partySize: data.partySize,
    settings: {
      ...(commsSettings ?? DEFAULT_COMMUNICATION_SETTINGS),
      groupRequestMinPartySize:
        commsSettings?.groupRequestMinPartySize ??
        venue.groupRequestMinPartySize ??
        null,
    },
  });

  const created = await prisma.$transaction(async (tx) => {
    const input = await buildAvailabilityInput(
      {
        venueId: venue.id,
        date: data.dateTime.slice(0, 10),
        partySize: data.partySize,
        serviceId: service.id,
        channel,
      },
      tx,
    );

    if (!input || !validateSlotAvailable(input, data.dateTime)) {
      throw new Error("SLOT_UNAVAILABLE");
    }

    const slot = calculateSlots(input).find((s) => s.dateTime === data.dateTime);

    let resolvedTableIds: string[] | undefined = slot?.tableIds;

    if (data.tableIds?.length && venue.capacityMode === "tables") {
      const tables = await tx.table.findMany({
        where: {
          id: { in: data.tableIds },
          zone: { venueId: venue.id },
        },
      });
      if (tables.length !== data.tableIds.length) {
        throw new Error("INVALID_TABLES");
      }

      const totalCapacity = tables.reduce((s, t) => s + t.maxCapacity, 0);
      if (totalCapacity < data.partySize) {
        throw new Error("CAPACITY_TOO_LOW");
      }

      if (tables.some((t) => t.status === "BLOCKED")) {
        throw new Error("TABLE_BLOCKED");
      }

      const resStart = new Date(data.dateTime);
      const resEnd = addMinutes(
        resStart,
        durationMinutes + venue.bufferMinutes,
      );

      const overlapping = await tx.reservation.findMany({
        where: {
          venueId: venue.id,
          status: { in: [...ACTIVE_RESERVATION_STATUSES] },
          dateTime: { lt: resEnd },
          tables: { some: { tableId: { in: data.tableIds } } },
        },
      });

      for (const other of overlapping) {
        const otherEnd = addMinutes(
          other.dateTime,
          other.durationMinutes + venue.bufferMinutes,
        );
        if (other.dateTime < resEnd && otherEnd > resStart) {
          throw new Error("TABLE_CONFLICT");
        }
      }

      resolvedTableIds = data.tableIds;
    }

    let guest = await tx.guest.findFirst({
      where: {
        venueId: venue.id,
        email: data.email,
      },
    });

    const optInPhone = Boolean(data.marketingPhone && (data.phone ?? guest?.phone));
    const consent =
      data.marketingEmail || optInPhone
        ? {
            ...(data.marketingEmail ? { marketingEmail: true } : {}),
            ...(optInPhone ? { marketingSms: true, marketingWhatsapp: true } : {}),
            marketingConsentAt: new Date(),
            marketingConsentSource: "BOOKING" as const,
          }
        : {};

    if (!guest) {
      guest = await tx.guest.create({
        data: {
          venueId: venue.id,
          email: data.email,
          phone: data.phone,
          firstName: data.firstName,
          lastName: data.lastName,
          allergies: data.allergies,
          ...consent,
        },
      });
    } else {
      guest = await tx.guest.update({
        where: { id: guest.id },
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone ?? guest.phone,
          allergies: data.allergies ?? guest.allergies,
          ...consent,
        },
      });
    }

    let promoMeta: { promoCodeId: string; discountCents: number } | null = null;
    if (data.promoCode) {
      const promo = await validatePromo({
        code: data.promoCode,
        venueId: venue.id,
        partySize: data.partySize,
        date: data.dateTime.slice(0, 10),
      });
      if (!promo.ok) throw new Error(promo.error);
      promoMeta = {
        promoCodeId: promo.promoCodeId,
        discountCents: promo.discountCents,
      };
    }

    let tierDiscountCents = 0;
    if (
      data.dinerUserId &&
      (data.source === "MARKETPLACE" || data.source === undefined)
    ) {
      const diner = await tx.user.findUnique({
        where: { id: data.dinerUserId },
        select: { loyaltyPoints: true },
      });
      if (diner && venue.depositAmountCents > 0) {
        const tierBps = getPlatformDiscountBps(diner.loyaltyPoints);
        tierDiscountCents = Math.floor(
          (venue.depositAmountCents * tierBps) / 10000,
        );
      }
    }

    const totalDiscountCents =
      (promoMeta?.discountCents ?? 0) + tierDiscountCents;

    const reservation = await tx.reservation.create({
      data: {
        venueId: venue.id,
        serviceId: service.id,
        guestId: guest.id,
        dinerUserId: data.dinerUserId,
        dateTime: new Date(data.dateTime),
        partySize: data.partySize,
        durationMinutes: slot?.durationMinutes ?? durationMinutes,
        status: initial.status,
        source,
        notes: data.notes,
        allergies: data.allergies,
        occasion: data.occasion,
        stripeCustomerId: data.stripeCustomerId,
        stripePaymentMethodId: data.stripePaymentMethodId,
        depositAmountCents: data.depositAmountCents,
        depositStatus: data.depositStatus,
        stripeCheckoutSessionId: data.stripeCheckoutSessionId,
        stripePaymentIntentId: data.stripePaymentIntentId,
        commissionAmountCents: data.commissionAmountCents,
        promoCodeId: promoMeta?.promoCodeId,
        discountCents: totalDiscountCents > 0 ? totalDiscountCents : undefined,
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: initial.status,
            note:
              initial.status === "GROUP_REQUESTED"
                ? "Grupo solicitado: pendiente de aprobación"
                : initial.notification === "RECEIVED"
                  ? "Pendiente de validación por el local"
                  : data.source === "MARKETPLACE"
                    ? "Reserva marketplace"
                    : "Reserva creada",
          },
        },
        tables: resolvedTableIds?.length
          ? {
              create: resolvedTableIds.map((tableId) => ({ tableId })),
            }
          : undefined,
      },
      include: {
        guest: true,
        service: true,
        venue: true,
      },
    });

    await tx.guest.update({
      where: { id: guest.id },
      data: { visitCount: { increment: 1 } },
    });

    if (promoMeta) {
      await tx.promoRedemption.create({
        data: {
          promoCodeId: promoMeta.promoCodeId,
          reservationId: reservation.id,
          guestId: guest.id,
          discountCents: promoMeta.discountCents,
        },
      });
      await tx.promoCode.update({
        where: { id: promoMeta.promoCodeId },
        data: { usedCount: { increment: 1 } },
      });
    }

    if (resolvedTableIds?.length) {
      for (const tableId of resolvedTableIds) {
        await tx.table.update({
          where: { id: tableId },
          data: { status: "RESERVED" },
        });
      }
    }

    return reservation;
  });

  // Push al equipo (no bloqueante: un fallo de push nunca rompe la reserva).
  if (!data.createdByStaffUserId) {
    queueReservationPush(
      created.status === "PENDING" || created.status === "GROUP_REQUESTED"
        ? "PENDING_REQUEST"
        : "NEW_RESERVATION",
      created,
    );
  }

  if (data.notify !== false) {
    await safeSendReservationNotification(created, initial.notification);
  }

  return created;
}

export async function updateReservation(
  reservationId: string,
  venueId: string,
  data: {
    status?: ReservationStatus;
    partySize?: number;
    dateTime?: string;
    notes?: string;
    servedById?: string | null;
  },
  changedBy?: string,
) {
  const existing = await prisma.reservation.findFirst({
    where: { id: reservationId, venueId },
  });
  if (!existing) throw new Error("NOT_FOUND");

  // Mismo estado = no-op (evita historial duplicado por doble clic).
  const statusChange =
    data.status && data.status !== existing.status ? data.status : undefined;
  if (statusChange && !canTransition(existing.status, statusChange)) {
    throw new Error("INVALID_TRANSITION");
  }

  if (data.servedById) {
    const member = await prisma.membership.findUnique({
      where: { userId_venueId: { userId: data.servedById, venueId } },
    });
    if (!member) throw new Error("INVALID_STAFF");
  }

  let newDurationMinutes: number | undefined;
  if (data.dateTime || data.partySize) {
    const targetDateTime = data.dateTime ?? existing.dateTime.toISOString();
    const input = await buildAvailabilityInput({
      venueId,
      date: targetDateTime.slice(0, 10),
      partySize: data.partySize ?? existing.partySize,
      serviceId: existing.serviceId,
      excludeReservationId: reservationId,
      // Un cambio del equipo solo respeta el aforo físico; uno del cliente
      // (agente IA, enlace) respeta las reglas online.
      channel: changedBy ? "staff" : "online",
    });
    if (!input || !validateSlotAvailable(input, targetDateTime)) {
      throw new Error("SLOT_UNAVAILABLE");
    }
    if (data.partySize && data.partySize !== existing.partySize) {
      newDurationMinutes = calculateSlots(input).find(
        (s) => s.dateTime === new Date(targetDateTime).toISOString(),
      )?.durationMinutes;
    }
  }

  const updated = await prisma.reservation.update({
    where: { id: reservationId },
    data: {
      status: statusChange,
      partySize: data.partySize,
      durationMinutes: newDurationMinutes,
      dateTime: data.dateTime ? new Date(data.dateTime) : undefined,
      notes: data.notes,
      servedById: data.servedById,
      statusHistory: statusChange
        ? {
            create: {
              fromStatus: existing.status,
              toStatus: statusChange,
              changedBy,
            },
          }
        : undefined,
    },
    include: { guest: true, service: true, venue: true },
  });

  // Push al equipo (no bloqueante). Sin `changedBy` el cambio viene del
  // cliente (agente IA / canales); con `changedBy` es un miembro del equipo,
  // al que no se le notifica su propio cambio.
  const changedByGuest = !changedBy;
  if (statusChange === "CANCELLED" && changedByGuest) {
    queueReservationPush("CANCELLATION", updated);
  } else if (statusChange === "PENDING" || statusChange === "GROUP_REQUESTED") {
    queueReservationPush("PENDING_REQUEST", updated, {
      excludeEmail: changedBy,
    });
  } else if (
    !statusChange &&
    ((data.dateTime !== undefined &&
      new Date(data.dateTime).getTime() !== existing.dateTime.getTime()) ||
      (data.partySize !== undefined && data.partySize !== existing.partySize) ||
      (data.notes !== undefined && data.notes !== existing.notes))
  ) {
    queueReservationPush("MODIFICATION", updated, { excludeEmail: changedBy });
  }

  for (const type of notificationsForUpdate({ previous: existing, next: updated })) {
    await safeSendReservationNotification(updated, type);
  }

  if (!statusChange) return updated;

  if (statusChange === "NO_SHOW") {
    await prisma.guest.update({
      where: { id: updated.guestId },
      data: { noShowCount: { increment: 1 } },
    });
    // Penalización no-show a la tarjeta en garantía (no bloqueante).
    const { safeChargeNoShowPenalty } = await import("@/domain/payments/stripe-service");
    await safeChargeNoShowPenalty(reservationId);
  } else if (existing.status === "NO_SHOW") {
    // Corrección de un no-show: el cliente sí ha venido.
    await prisma.guest.updateMany({
      where: { id: updated.guestId, noShowCount: { gt: 0 } },
      data: { noShowCount: { decrement: 1 } },
    });
  }

  if (isVisitFinished(statusChange)) {
    await awardLoyaltyPoints(reservationId);
    await pushIfCompleted(reservationId);
  }

  if (statusChange === "SEATED" || isVisitFinished(statusChange)) {
    // SEATED ocupa la mesa; RELEASED/COMPLETED la devuelven a libre para que
    // vuelva a estar disponible en el mapa y para nuevas reservas.
    const tableLinks = await prisma.reservationTable.findMany({
      where: { reservationId },
    });
    const tableIds = tableLinks.map((link) => link.tableId);
    if (tableIds.length) {
      await prisma.table.updateMany({
        where: {
          id: { in: tableIds },
          status: { not: "BLOCKED" },
        },
        data: { status: statusChange === "SEATED" ? "OCCUPIED" : "FREE" },
      });
    }
  }

  return updated;
}

export async function getDashboardStats(venueId: string) {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [todayCount, weekCount, byStatus, bySource] = await Promise.all([
    prisma.reservation.count({
      where: {
        venueId,
        dateTime: { gte: startOfToday, lte: endOfToday },
        status: { notIn: ["CANCELLED"] },
      },
    }),
    prisma.reservation.count({
      where: {
        venueId,
        dateTime: { gte: weekAgo },
        status: { notIn: ["CANCELLED"] },
      },
    }),
    prisma.reservation.groupBy({
      by: ["status"],
      where: { venueId, dateTime: { gte: weekAgo } },
      _count: true,
    }),
    prisma.reservation.groupBy({
      by: ["source"],
      where: { venueId, dateTime: { gte: weekAgo } },
      _count: true,
    }),
  ]);

  return { todayCount, weekCount, byStatus, bySource };
}
