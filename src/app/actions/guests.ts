"use server";

import { revalidatePath } from "next/cache";
import {
  createGuest as createGuestService,
  deleteGuest as deleteGuestService,
  findExistingForImport,
  importGuests as importGuestsService,
  updateGuestProfile,
  type GuestInput,
  type ImportResult,
} from "@/domain/crm/guest-service";
import {
  createTag as createTagService,
  deleteTag as deleteTagService,
  updateTag as updateTagService,
} from "@/domain/crm/tag-service";
import type { ExistingGuestKey, ImportRecord } from "@/domain/crm/guest-import";
import { runCrmAction, type ActionResult } from "@/lib/crm-action";

// Alta, edición, borrado, etiquetas e importación: solo MANAGER/OWNER.
// El local siempre se deriva de la sesión (cookie validada contra membresías).

export async function createGuestAction(input: GuestInput) {
  return runCrmAction(
    async ({ venueId, userName }) => {
      const g = await createGuestService(venueId, input, userName);
      return { id: g.id };
    },
    { manage: true },
  );
}

export async function updateGuestAction(guestId: string, input: GuestInput) {
  return runCrmAction(
    async ({ venueId, userName }) => {
      await updateGuestProfile(venueId, guestId, input, userName);
      revalidatePath(`/dashboard/guests/${guestId}`);
    },
    { manage: true },
  );
}

export async function deleteGuestAction(guestId: string) {
  return runCrmAction(({ venueId }) => deleteGuestService(venueId, guestId), { manage: true });
}

export async function createTagAction(name: string, color?: string) {
  return runCrmAction(
    async ({ venueId }) => {
      const t = await createTagService(venueId, name, color);
      return { id: t.id };
    },
    { manage: true },
  );
}

export async function updateTagAction(tagId: string, data: { name?: string; color?: string }) {
  return runCrmAction(({ venueId }) => updateTagService(venueId, tagId, data).then(() => undefined), {
    manage: true,
    revalidate: ["/dashboard/guests", "/dashboard/segments"],
  });
}

export async function deleteTagAction(tagId: string) {
  return runCrmAction(({ venueId }) => deleteTagService(venueId, tagId).then(() => undefined), {
    manage: true,
  });
}

/** Vista previa de importación: qué claves del fichero ya existen en el local. */
export async function lookupImportMatchesAction(keys: {
  emails: string[];
  phones: string[];
}): Promise<ActionResult<ExistingGuestKey[]>> {
  return runCrmAction(
    ({ venueId }) =>
      findExistingForImport(venueId, {
        emails: keys.emails.slice(0, 10000),
        phones: keys.phones.slice(0, 10000),
      }),
    { manage: true },
  );
}

/** Importa un lote de filas ya mapeadas. El cliente envía lotes secuenciales. */
export async function importGuestsAction(
  records: ImportRecord[],
): Promise<ActionResult<ImportResult>> {
  return runCrmAction(({ venueId }) => importGuestsService(venueId, records), { manage: true });
}
