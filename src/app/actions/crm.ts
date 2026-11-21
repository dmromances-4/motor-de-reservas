"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireVenueAccess } from "@/lib/auth";
import { getCrmAccess, requireCrmManager } from "@/lib/crm-access";
import type { SegmentFilters } from "@/domain/crm/segment-service";
import { consentChangeData } from "@/domain/crm/consent";
import { consentEvent } from "@/domain/crm/guest-events";
import { setGuestTags } from "@/domain/crm/tag-service";
import { addNote } from "@/domain/crm/crm-service";

export async function updateGuest(
  venueId: string,
  guestId: string,
  data: {
    notes?: string;
    allergies?: string;
    tagIds?: string[];
    marketingEmail?: boolean;
    marketingSms?: boolean;
    marketingWhatsapp?: boolean;
  },
) {
  const { userName } = await requireCrmManager(venueId);
  const current = await prisma.guest.findFirst({ where: { id: guestId, venueId } });
  if (!current) throw new Error("GUEST_NOT_FOUND");
  const { tagIds, notes, allergies, ...consent } = data;
  const change = consentChangeData(current, consent, "MANUAL");
  const ev = consentEvent(current, change, userName);
  await prisma.guest.update({
    where: { id: guestId, venueId },
    data: { notes, allergies, ...change, ...(ev ? { events: { create: [ev] } } : {}) },
  });
  if (tagIds) await setGuestTags(venueId, guestId, tagIds);
  revalidatePath(`/dashboard/guests/${guestId}`);
}

/** Todo el equipo (también HOST) puede añadir notas. */
export async function addGuestNote(venueId: string, guestId: string, body: string) {
  const { userId } = await getCrmAccess(venueId);
  await addNote(venueId, guestId, body, { authorId: userId });
  revalidatePath(`/dashboard/guests/${guestId}`);
}

export async function createSegment(venueId: string, name: string, filters: SegmentFilters) {
  await requireCrmManager(venueId);
  await prisma.guestSegment.create({
    data: { venueId, name, filters },
  });
  revalidatePath("/dashboard/segments");
}

export async function deleteSegment(venueId: string, segmentId: string) {
  await requireVenueAccess(venueId);
  await requireCrmManager(venueId);
  await prisma.guestSegment.delete({
    where: { id: segmentId, venueId },
  });
  revalidatePath("/dashboard/segments");
}
