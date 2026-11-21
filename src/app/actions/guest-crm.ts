"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { runCrmAction } from "@/lib/crm-action";
import { GuestError } from "@/domain/crm/guest-service";
import {
  addNote,
  addToSegment,
  bulkTag,
  deleteNote,
  quickSearchGuests,
  setNotePinned,
  updatePreferences,
  type BulkSelection,
} from "@/domain/crm/crm-service";
import { dismissDuplicate, mergeGuests } from "@/domain/crm/merge-service";
import { anonymizeGuest } from "@/domain/crm/gdpr-service";
import { syncGuests, updateAutoTagConfig } from "@/domain/crm/crm-sync-service";
import { isAutoTagRule } from "@/domain/crm/auto-tags";
import type { MergeChoices } from "@/domain/crm/merge";
import type { GuestPreferencesInput } from "@/domain/crm/preferences";

const guestPath = (id: string) => `/dashboard/guests/${id}`;

// --- Búsqueda rápida (todo el equipo) --------------------------------------

export async function quickSearchGuestsAction(q: string) {
  return runCrmAction(({ venueId }) => quickSearchGuests(venueId, q), { revalidate: [] });
}

// --- Notas (todo el equipo añade; fijar/borrar solo encargados) -------------

export async function addGuestNoteAction(guestId: string, body: string, pinned = false) {
  return runCrmAction(
    async ({ venueId, userId }) => {
      await addNote(venueId, guestId, body, { authorId: userId, pinned });
    },
    { revalidate: [guestPath(guestId)] },
  );
}

export async function setNotePinnedAction(noteId: string, pinned: boolean) {
  return runCrmAction(
    async ({ venueId }) => {
      const guestId = await setNotePinned(venueId, noteId, pinned);
      revalidatePath(guestPath(guestId));
    },
    { manage: true, revalidate: [] },
  );
}

export async function deleteNoteAction(noteId: string) {
  return runCrmAction(
    async ({ venueId }) => {
      const guestId = await deleteNote(venueId, noteId);
      revalidatePath(guestPath(guestId));
    },
    { manage: true, revalidate: [] },
  );
}

// --- Ficha -------------------------------------------------------------------

export async function updatePreferencesAction(guestId: string, input: GuestPreferencesInput) {
  return runCrmAction(
    async ({ venueId, userName }) => {
      await updatePreferences(venueId, guestId, input, userName);
    },
    { manage: true, revalidate: [guestPath(guestId), "/dashboard/guests"] },
  );
}

export async function anonymizeGuestAction(guestId: string, confirmation: string) {
  return runCrmAction(
    async ({ venueId, userName }) => {
      if (confirmation.trim().toUpperCase() !== "ANONIMIZAR") {
        throw new GuestError("Escribe ANONIMIZAR para confirmar");
      }
      await anonymizeGuest(venueId, guestId, userName);
    },
    { manage: true, revalidate: [guestPath(guestId), "/dashboard/guests"] },
  );
}

// --- Duplicados ---------------------------------------------------------------

export async function mergeGuestsAction(primaryId: string, secondaryId: string, choices: MergeChoices) {
  return runCrmAction(
    ({ venueId, userName }) => mergeGuests(venueId, primaryId, secondaryId, choices, userName),
    { manage: true, revalidate: ["/dashboard/guests", "/dashboard/guests/duplicates", guestPath(primaryId)] },
  );
}

export async function dismissDuplicateAction(a: string, b: string) {
  return runCrmAction(({ venueId }) => dismissDuplicate(venueId, a, b), {
    manage: true,
    revalidate: ["/dashboard/guests/duplicates"],
  });
}

// --- Acciones masivas ------------------------------------------------------------

export async function bulkTagAction(selection: BulkSelection, tagId: string, add: boolean) {
  return runCrmAction(({ venueId }) => bulkTag(venueId, selection, tagId, add), { manage: true });
}

export async function addToSegmentAction(
  selection: BulkSelection,
  target: { segmentId: string } | { name: string },
) {
  return runCrmAction(({ venueId }) => addToSegment(venueId, selection, target), {
    manage: true,
    revalidate: ["/dashboard/guests", "/dashboard/segments"],
  });
}

// --- Etiquetas automáticas ---------------------------------------------------------

export async function updateAutoTagConfigAction(rule: string, config: unknown) {
  return runCrmAction(
    async ({ venueId }) => {
      if (!isAutoTagRule(rule)) throw new GuestError("Regla desconocida");
      await updateAutoTagConfig(venueId, rule, config);
      return syncGuests(venueId);
    },
    { manage: true, revalidate: ["/dashboard/guests", "/dashboard/guests/auto-tags"] },
  );
}

export async function recalculateCrmAction() {
  return runCrmAction(({ venueId }) => syncGuests(venueId), {
    manage: true,
    revalidate: ["/dashboard/guests", "/dashboard/guests/auto-tags"],
  });
}

// --- Datos para "Nueva reserva" desde el CRM ----------------------------------------

export async function bookingContextAction() {
  return runCrmAction(
    async ({ venueId }) => {
      const venue = await prisma.venue.findUnique({
        where: { id: venueId },
        select: {
          slug: true,
          timezone: true,
          services: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            select: { id: true, name: true },
          },
        },
      });
      if (!venue) throw new GuestError("Local no encontrado");
      return venue;
    },
    { revalidate: [] },
  );
}

/** Huecos del día para el equipo (canal "staff": sin reglas de reserva online). */
export async function staffSlotsAction(date: string, partySize: number) {
  return runCrmAction(
    async ({ venueId }) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new GuestError("Fecha no válida");
      const pax = Math.max(1, Math.min(50, Math.floor(partySize)));
      const { buildAvailabilityInput } = await import("@/domain/availability/fetch-context");
      const { calculateSlots } = await import("@/domain/availability/engine");
      const services = await prisma.service.findMany({
        where: { venueId, isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true },
      });
      const perService = await Promise.all(
        services.map(async (s) => {
          const input = await buildAvailabilityInput({
            venueId,
            date,
            partySize: pax,
            serviceId: s.id,
            channel: "staff",
          });
          return input && input.service.id === s.id
            ? calculateSlots(input).map((slot) => ({ dateTime: slot.dateTime, serviceId: s.id, serviceName: s.name }))
            : [];
        }),
      );
      // Hoy no se ofrecen horas ya pasadas (margen de 15 min para el walk-in).
      const minTime = Date.now() - 15 * 60_000;
      return perService
        .flat()
        .filter((s) => new Date(s.dateTime).getTime() >= minTime)
        .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
    },
    { revalidate: [] },
  );
}

export type StaffReservationInput = {
  guestId?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  serviceId: string;
  dateTime: string;
  partySize: number;
  notes?: string;
  source: "PHONE" | "WALK_IN";
};

/** Reserva creada por el equipo desde el CRM (búsqueda rápida o ficha). */
export async function createStaffReservationAction(input: StaffReservationInput) {
  return runCrmAction(
    async ({ venueId, userId }) => {
      const venue = await prisma.venue.findUnique({ where: { id: venueId }, select: { slug: true } });
      if (!venue) throw new GuestError("Local no encontrado");
      const guest = input.guestId
        ? await prisma.guest.findFirst({ where: { id: input.guestId, venueId } })
        : null;
      if (input.guestId && !guest) throw new GuestError("Cliente no encontrado");
      if (guest?.anonymizedAt) throw new GuestError("El cliente está anonimizado");
      const firstName = (guest?.firstName ?? input.firstName ?? "").trim();
      if (!firstName) throw new GuestError("El nombre es obligatorio");
      const email = guest?.email ?? input.email?.trim() ?? "";
      const phone = guest?.phone ?? input.phone?.trim() ?? undefined;
      const { createReservation } = await import("@/domain/reservations/service");
      try {
        const r = await createReservation({
          slug: venue.slug,
          guestId: guest?.id,
          serviceId: input.serviceId,
          dateTime: input.dateTime,
          partySize: Math.max(1, Math.min(50, Math.floor(input.partySize))),
          firstName,
          lastName: guest?.lastName ?? input.lastName?.trim() ?? undefined,
          // Sin email: dirección interna única para no fusionar clientes distintos.
          email: email || `${(phone ?? "sin-telefono").replace(/\D/g, "") || "cliente"}.${Date.now()}@manual.local`,
          phone: phone || undefined,
          notes: input.notes?.trim() || undefined,
          source: input.source,
          createdByStaffUserId: userId,
        });
        return { id: r.id, guestId: r.guestId };
      } catch (e) {
        const code = e instanceof Error ? e.message : "";
        const messages: Record<string, string> = {
          SLOT_UNAVAILABLE: "Esa hora ya no está disponible",
          NO_AVAILABILITY: "Esa hora ya no está disponible",
          TABLE_CONFLICT: "La mesa ya está ocupada a esa hora",
          GUEST_NOT_FOUND: "Cliente no encontrado",
        };
        if (messages[code]) throw new GuestError(messages[code]);
        throw e;
      }
    },
    { revalidate: ["/dashboard/reservations", "/dashboard/host", "/dashboard/guests"] },
  );
}
