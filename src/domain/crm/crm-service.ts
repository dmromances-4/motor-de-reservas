import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { buildGuestListWhere, type GuestListFilters } from "./guest-list";
import { guestAlerts, guestPreferencesSchema, parsePreferences, type GuestAlert } from "./preferences";
import { GuestError } from "./guest-service";
import type { SegmentFilters } from "./segment-service";

/**
 * Operaciones del CRM que no son de la ficha: búsqueda rápida, notas,
 * preferencias, acciones masivas y avisos para sala.
 */

// ---------------------------------------------------------------------------
// Búsqueda rápida (Ctrl/Cmd+K)
// ---------------------------------------------------------------------------

export type QuickSearchResult = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  visits: number;
  lastVisitAt: string | null;
  isVip: boolean;
  hasAllergies: boolean;
};

export async function quickSearchGuests(venueId: string, rawQuery: string, limit = 8) {
  const q = rawQuery.trim().slice(0, 100);
  if (q.length < 2) return [];
  const where = buildGuestListWhere(venueId, { q });
  const guests = await prisma.guest.findMany({
    where: { ...where, anonymizedAt: null },
    orderBy: [{ visitCount: "desc" }, { updatedAt: "desc" }],
    take: limit,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      visitCount: true,
      lastVisitAt: true,
      isVip: true,
      allergies: true,
      preferences: true,
      tagAssignments: { where: { tag: { autoRule: "VIP" } }, select: { tagId: true } },
    },
  });
  return guests.map<QuickSearchResult>((g) => ({
    id: g.id,
    name: `${g.firstName} ${g.lastName ?? ""}`.trim(),
    phone: g.phone,
    email: g.email,
    visits: g.visitCount,
    lastVisitAt: g.lastVisitAt?.toISOString() ?? null,
    isVip: g.isVip || g.tagAssignments.length > 0,
    hasAllergies: !!g.allergies?.trim() || parsePreferences(g.preferences).allergens.length > 0,
  }));
}

// ---------------------------------------------------------------------------
// Notas
// ---------------------------------------------------------------------------

export async function addNote(
  venueId: string,
  guestId: string,
  body: string,
  opts: { authorId?: string; pinned?: boolean } = {},
) {
  const text = body.trim().slice(0, 2000);
  if (!text) throw new GuestError("La nota está vacía");
  const guest = await prisma.guest.findFirst({ where: { id: guestId, venueId }, select: { anonymizedAt: true } });
  if (!guest) throw new GuestError("Cliente no encontrado");
  if (guest.anonymizedAt) throw new GuestError("El cliente está anonimizado");
  return prisma.guestNote.create({
    data: { guestId, body: text, authorId: opts.authorId, pinned: !!opts.pinned },
  });
}

async function noteOfVenue(venueId: string, noteId: string) {
  const note = await prisma.guestNote.findFirst({ where: { id: noteId, guest: { venueId } } });
  if (!note) throw new GuestError("Nota no encontrada");
  return note;
}

export async function setNotePinned(venueId: string, noteId: string, pinned: boolean) {
  const note = await noteOfVenue(venueId, noteId);
  await prisma.guestNote.update({ where: { id: note.id }, data: { pinned } });
  return note.guestId;
}

export async function deleteNote(venueId: string, noteId: string) {
  const note = await noteOfVenue(venueId, noteId);
  await prisma.guestNote.delete({ where: { id: note.id } });
  return note.guestId;
}

// ---------------------------------------------------------------------------
// Preferencias
// ---------------------------------------------------------------------------

export async function updatePreferences(
  venueId: string,
  guestId: string,
  input: unknown,
  actorName?: string | null,
) {
  const prefs = guestPreferencesSchema.parse(input);
  const guest = await prisma.guest.findFirst({ where: { id: guestId, venueId } });
  if (!guest) throw new GuestError("Cliente no encontrado");
  if (guest.anonymizedAt) throw new GuestError("El cliente está anonimizado");
  await prisma.guest.update({
    where: { id: guestId },
    data: {
      preferences: prefs as Prisma.InputJsonValue,
      events: { create: { type: "PREFERENCES_UPDATED", actorName: actorName ?? null } },
    },
  });
  return prefs;
}

// ---------------------------------------------------------------------------
// Acciones masivas
// ---------------------------------------------------------------------------

export const MAX_BULK = 5000;

/** Selección: ids explícitos o "todos los que cumplen los filtros". */
export type BulkSelection = { ids: string[] } | { filters: GuestListFilters };

export async function resolveSelection(venueId: string, sel: BulkSelection): Promise<string[]> {
  const where =
    "ids" in sel
      ? { venueId, id: { in: sel.ids.slice(0, MAX_BULK) } }
      : buildGuestListWhere(venueId, sel.filters);
  const rows = await prisma.guest.findMany({ where, select: { id: true }, take: MAX_BULK });
  return rows.map((r) => r.id);
}

async function manualTagOfVenue(venueId: string, tagId: string) {
  const tag = await prisma.guestTag.findFirst({ where: { id: tagId, venueId } });
  if (!tag) throw new GuestError("Etiqueta no encontrada");
  if (tag.autoRule) throw new GuestError("Las etiquetas automáticas se asignan solas");
  return tag;
}

export async function bulkTag(venueId: string, sel: BulkSelection, tagId: string, add: boolean) {
  await manualTagOfVenue(venueId, tagId);
  const ids = await resolveSelection(venueId, sel);
  if (!ids.length) return { selected: 0, changed: 0 };
  if (add) {
    const res = await prisma.guestTagAssignment.createMany({
      data: ids.map((guestId) => ({ guestId, tagId, source: "MANUAL" })),
      skipDuplicates: true,
    });
    return { selected: ids.length, changed: res.count };
  }
  const res = await prisma.guestTagAssignment.deleteMany({
    where: { tagId, guestId: { in: ids }, source: "MANUAL" },
  });
  return { selected: ids.length, changed: res.count };
}

/**
 * Añade clientes a un segmento existente (lista explícita `guestIds`) o crea
 * uno nuevo con ellos.
 */
export async function addToSegment(
  venueId: string,
  sel: BulkSelection,
  target: { segmentId: string } | { name: string },
) {
  const ids = await resolveSelection(venueId, sel);
  if (!ids.length) throw new GuestError("No hay clientes seleccionados");
  if ("name" in target) {
    const name = target.name.trim().slice(0, 100);
    if (!name) throw new GuestError("Pon un nombre al segmento");
    const filters: SegmentFilters = { guestIds: ids };
    const seg = await prisma.guestSegment.create({
      data: { venueId, name, filters: filters as Prisma.InputJsonValue },
    });
    return { segmentId: seg.id, added: ids.length };
  }
  const seg = await prisma.guestSegment.findFirst({ where: { id: target.segmentId, venueId } });
  if (!seg) throw new GuestError("Segmento no encontrado");
  const filters = (seg.filters ?? {}) as SegmentFilters;
  const current = new Set(filters.guestIds ?? []);
  const before = current.size;
  for (const id of ids) current.add(id);
  if (current.size > 20_000) throw new GuestError("Un segmento admite como máximo 20.000 clientes añadidos a mano");
  await prisma.guestSegment.update({
    where: { id: seg.id },
    data: { filters: { ...filters, guestIds: [...current] } as Prisma.InputJsonValue },
  });
  return { segmentId: seg.id, added: current.size - before };
}

// ---------------------------------------------------------------------------
// Avisos para sala (reserva y vista Host)
// ---------------------------------------------------------------------------

/** Avisos de cada cliente para la fecha de su reserva. Clave: guestId. */
export async function loadGuestAlerts(
  venueId: string,
  items: Array<{ guestId: string; at: Date }>,
): Promise<Map<string, GuestAlert[]>> {
  const ids = [...new Set(items.map((i) => i.guestId))];
  const out = new Map<string, GuestAlert[]>();
  if (!ids.length) return out;
  const guests = await prisma.guest.findMany({
    where: { venueId, id: { in: ids } },
    select: {
      id: true,
      preferences: true,
      allergies: true,
      isVip: true,
      birthday: true,
      anniversary: true,
      noShowCount: true,
      guestNotes: { where: { pinned: true }, select: { body: true }, orderBy: { createdAt: "desc" }, take: 3 },
      tagAssignments: { where: { tag: { autoRule: "VIP" } }, select: { tagId: true } },
    },
  });
  const atByGuest = new Map(items.map((i) => [i.guestId, i.at]));
  for (const g of guests) {
    out.set(
      g.id,
      guestAlerts(
        {
          preferences: g.preferences,
          allergies: g.allergies,
          isVip: g.isVip,
          autoVip: g.tagAssignments.length > 0,
          birthday: g.birthday,
          anniversary: g.anniversary,
          noShowCount: g.noShowCount,
          pinnedNotes: g.guestNotes.map((n) => n.body),
        },
        atByGuest.get(g.id),
      ),
    );
  }
  return out;
}
