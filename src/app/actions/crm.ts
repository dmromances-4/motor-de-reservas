"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireVenueAccess } from "@/lib/auth";
import type { SegmentFilters } from "@/domain/crm/segment-service";
import { consentChangeData } from "@/domain/crm/consent";
import { setGuestTags } from "@/domain/crm/tag-service";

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
  await requireVenueAccess(venueId);
  const current = await prisma.guest.findFirst({ where: { id: guestId, venueId } });
  if (!current) throw new Error("GUEST_NOT_FOUND");
  const { tagIds, notes, allergies, ...consent } = data;
  await prisma.guest.update({
    where: { id: guestId, venueId },
    data: { notes, allergies, ...consentChangeData(current, consent, "MANUAL") },
  });
  if (tagIds) await setGuestTags(venueId, guestId, tagIds);
  revalidatePath(`/dashboard/guests/${guestId}`);
}

export async function addGuestNote(
  venueId: string,
  guestId: string,
  body: string,
  authorId?: string,
) {
  await requireVenueAccess(venueId);
  const guest = await prisma.guest.findFirst({ where: { id: guestId, venueId } });
  if (!guest) throw new Error("GUEST_NOT_FOUND");
  await prisma.guestNote.create({
    data: { guestId, body, authorId },
  });
  revalidatePath(`/dashboard/guests/${guestId}`);
}

export async function createSegment(
  venueId: string,
  name: string,
  filters: SegmentFilters,
) {
  await requireVenueAccess(venueId);
  await prisma.guestSegment.create({
    data: { venueId, name, filters },
  });
  revalidatePath("/dashboard/segments");
}

export async function deleteSegment(venueId: string, segmentId: string) {
  await requireVenueAccess(venueId);
  await prisma.guestSegment.delete({
    where: { id: segmentId, venueId },
  });
  revalidatePath("/dashboard/segments");
}
