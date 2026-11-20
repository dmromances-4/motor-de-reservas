"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireAuth, unstable_update } from "@/lib/auth";
import { createVenueSchema } from "@/lib/validations";
import { createVenueForUser } from "@/domain/venue/create-venue";

export type CreateVenueState = { ok: boolean; error?: string } | null;

const ERRORS: Record<string, string> = {
  USER_NOT_FOUND: "No se ha encontrado tu usuario. Vuelve a iniciar sesión.",
  NOT_STAFF: "Solo las cuentas de restaurante pueden crear un local.",
  ALREADY_HAS_VENUE: "Ya tienes un local asignado.",
};

export async function createVenueAction(
  _prev: CreateVenueState,
  formData: FormData,
): Promise<CreateVenueState> {
  const session = await requireAuth();
  const parsed = createVenueSchema.safeParse({
    venueName: String(formData.get("venueName") ?? "").trim(),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: "El nombre del local debe tener al menos 2 caracteres.",
    };
  }

  const result = await createVenueForUser({
    userId: session.user.id,
    venueName: parsed.data.venueName,
  });
  if (!result.ok) {
    return { ok: false, error: ERRORS[result.error] ?? "No se pudo crear el local." };
  }

  // Refresh the JWT so the new membership shows up without re-login.
  await unstable_update({});
  const cookieStore = await cookies();
  cookieStore.set("activeVenueId", result.venue.id, { path: "/" });
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
