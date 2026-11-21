import { addMinutes } from "date-fns";
import { allowedTransitions } from "@/domain/reservations/status";
import { toVenueIso } from "./time";

/**
 * Representación pública (API v1 y webhooks) de los objetos del dominio.
 * Nunca exponemos campos internos (Stripe, comisiones, ids de usuario…).
 */

type GuestLike = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
};

type ReservationLike = {
  id: string;
  confirmationCode: string;
  status: string;
  source: string;
  dateTime: Date;
  durationMinutes: number;
  partySize: number;
  notes: string | null;
  allergies: string | null;
  reconfirmedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  service?: { id: string; name: string } | null;
  guest?: GuestLike | null;
  guestId: string;
  serviceId: string;
  tables?: Array<{ table?: { id: string; name: string } | null; tableId: string }>;
};

export function serializeReservation(r: ReservationLike, timezone: string, livemode = true) {
  return {
    object: "reservation" as const,
    id: r.id,
    confirmationCode: r.confirmationCode,
    status: r.status,
    allowedTransitions: [...allowedTransitions(r.status)],
    source: r.source,
    start: toVenueIso(r.dateTime, timezone),
    end: toVenueIso(addMinutes(r.dateTime, r.durationMinutes), timezone),
    timezone,
    durationMinutes: r.durationMinutes,
    partySize: r.partySize,
    notes: r.notes,
    allergies: r.allergies,
    reconfirmedAt: r.reconfirmedAt ? toVenueIso(r.reconfirmedAt, timezone) : null,
    service: r.service ? { id: r.service.id, name: r.service.name } : { id: r.serviceId, name: null },
    guest: r.guest
      ? {
          id: r.guest.id,
          firstName: r.guest.firstName,
          lastName: r.guest.lastName,
          email: r.guest.email,
          phone: r.guest.phone,
        }
      : { id: r.guestId, firstName: null, lastName: null, email: null, phone: null },
    tables: (r.tables ?? []).map((t) => ({ id: t.table?.id ?? t.tableId, name: t.table?.name ?? null })),
    createdAt: toVenueIso(r.createdAt, timezone),
    updatedAt: toVenueIso(r.updatedAt, timezone),
    livemode,
  };
}

export type ApiReservation = ReturnType<typeof serializeReservation>;

type FullGuestLike = GuestLike & {
  company: string | null;
  notes: string | null;
  allergies: string | null;
  visitCount: number;
  noShowCount: number;
  lastVisitAt: Date | null;
  lifetimeSpendCents: number;
  marketingEmail: boolean;
  marketingSms: boolean;
  marketingWhatsapp: boolean;
  marketingConsentAt: Date | null;
  marketingConsentSource: string | null;
  preferredLanguage: string | null;
  createdAt: Date;
  updatedAt: Date;
  tagAssignments?: Array<{ tag: { name: string } }>;
};

export function serializeGuest(g: FullGuestLike, timezone: string, livemode = true) {
  return {
    object: "guest" as const,
    id: g.id,
    firstName: g.firstName,
    lastName: g.lastName,
    email: g.email,
    phone: g.phone,
    company: g.company,
    notes: g.notes,
    allergies: g.allergies,
    preferredLanguage: g.preferredLanguage,
    visitCount: g.visitCount,
    noShowCount: g.noShowCount,
    lastVisitAt: g.lastVisitAt ? toVenueIso(g.lastVisitAt, timezone) : null,
    lifetimeSpendCents: g.lifetimeSpendCents,
    marketingConsent: {
      email: g.marketingEmail,
      sms: g.marketingSms,
      whatsapp: g.marketingWhatsapp,
      updatedAt: g.marketingConsentAt ? toVenueIso(g.marketingConsentAt, timezone) : null,
      source: g.marketingConsentSource,
    },
    tags: (g.tagAssignments ?? []).map((a) => a.tag.name).sort(),
    createdAt: toVenueIso(g.createdAt, timezone),
    updatedAt: toVenueIso(g.updatedAt, timezone),
    livemode,
  };
}

export type ApiGuest = ReturnType<typeof serializeGuest>;

export const reservationInclude = {
  guest: true,
  service: { select: { id: true, name: true } },
  tables: { include: { table: { select: { id: true, name: true } } } },
} as const;

export const guestInclude = {
  tagAssignments: { include: { tag: { select: { name: true } } } },
} as const;
