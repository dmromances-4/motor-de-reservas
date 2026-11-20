"use server";

import { revalidatePath } from "next/cache";
import { requireVenueAccess } from "@/lib/auth";
import { getActiveVenueId } from "@/lib/venue-context";
import {
  createGuest as createGuestService,
  deleteGuest as deleteGuestService,
  findExistingForImport,
  GuestError,
  importGuests as importGuestsService,
  updateGuestProfile,
  type GuestInput,
  type ImportResult,
} from "@/domain/crm/guest-service";
import {
  createTag as createTagService,
  deleteTag as deleteTagService,
  TagError,
  updateTag as updateTagService,
} from "@/domain/crm/tag-service";
import type { ExistingGuestKey, ImportRecord } from "@/domain/crm/guest-import";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

/** El local siempre se deriva de la sesión (cookie validada contra membresías). */
async function activeVenue(): Promise<string> {
  const venueId = await getActiveVenueId();
  if (!venueId) throw new Error("NO_VENUE");
  await requireVenueAccess(venueId);
  return venueId;
}

async function run<T>(fn: (venueId: string) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const venueId = await activeVenue();
    const data = await fn(venueId);
    revalidatePath("/dashboard/guests");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof GuestError || e instanceof TagError) {
      return { ok: false, error: e.message };
    }
    if (e && typeof e === "object" && "issues" in e) {
      const issues = (e as { issues: Array<{ message: string }> }).issues;
      return { ok: false, error: issues.map((i) => i.message).join(". ") };
    }
    console.error("[guests action]", e);
    return { ok: false, error: "No se pudo completar la operación" };
  }
}

export async function createGuestAction(input: GuestInput) {
  return run(async (venueId) => {
    const g = await createGuestService(venueId, input);
    return { id: g.id };
  });
}

export async function updateGuestAction(guestId: string, input: GuestInput) {
  return run(async (venueId) => {
    await updateGuestProfile(venueId, guestId, input);
    revalidatePath(`/dashboard/guests/${guestId}`);
  });
}

export async function deleteGuestAction(guestId: string) {
  return run((venueId) => deleteGuestService(venueId, guestId));
}

export async function createTagAction(name: string, color?: string) {
  return run(async (venueId) => {
    const t = await createTagService(venueId, name, color);
    return { id: t.id };
  });
}

export async function updateTagAction(tagId: string, data: { name?: string; color?: string }) {
  return run(async (venueId) => {
    await updateTagService(venueId, tagId, data);
    revalidatePath("/dashboard/segments");
  });
}

export async function deleteTagAction(tagId: string) {
  return run((venueId) => deleteTagService(venueId, tagId));
}

/** Vista previa de importación: qué claves del fichero ya existen en el local. */
export async function lookupImportMatchesAction(keys: {
  emails: string[];
  phones: string[];
}): Promise<ActionResult<ExistingGuestKey[]>> {
  return run((venueId) =>
    findExistingForImport(venueId, {
      emails: keys.emails.slice(0, 10000),
      phones: keys.phones.slice(0, 10000),
    }),
  );
}

/** Importa un lote de filas ya mapeadas. El cliente envía lotes secuenciales. */
export async function importGuestsAction(
  records: ImportRecord[],
): Promise<ActionResult<ImportResult>> {
  return run((venueId) => importGuestsService(venueId, records));
}
