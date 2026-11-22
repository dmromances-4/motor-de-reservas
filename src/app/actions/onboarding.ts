"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { requireAuth, unstable_update } from "@/lib/auth";
import { requireSettingsEditor } from "@/lib/settings-access";
import { appBaseUrl, hasServerMapsKey } from "@/lib/google";
import { prisma } from "@/lib/prisma";
import { buildLaunchKit, type LaunchKit } from "@/domain/onboarding/launch-kit";
import { autocompletePlaces, type PlaceSuggestion } from "@/lib/google-places";
import { FloorPlanError } from "@/domain/floor-plan/floor-plan-service";
import {
  OnboardingError,
  completeOnboarding,
  createSampleData,
  createVenueForClient,
  deleteSampleData,
  getWizardData,
  goToStep,
  importGoogleBasics,
  keepCurrentFloor,
  saveDetailsStep,
  saveFloorStep,
  saveManualBasics,
  saveRulesStep,
  saveWidgetStep,
  setChecklistDismissed,
  setChecklistItem,
  type WizardData,
} from "@/domain/onboarding/onboarding-service";
import { firstZodMessage } from "@/domain/onboarding/wizard-schemas";
import type {
  BasicsInput,
  DetailsInput,
  FloorStepInput,
  RulesStepInput,
  WidgetStepInput,
} from "@/domain/onboarding/wizard-schemas";
import { isOnboardingStep } from "@/domain/onboarding/steps";
import type { ChecklistItemId } from "@/domain/onboarding/checklist";

export type WizardResult = { ok: true; data: WizardData } | { ok: false; error: string };
export type SimpleResult = { ok: true; message?: string } | { ok: false; error: string };

const ERRORS: Record<string, string> = {
  FORBIDDEN: "Solo el propietario o un encargado pueden configurar el local.",
  UNAUTHORIZED: "Tu sesión ha caducado. Vuelve a iniciar sesión.",
  SERVICE_NOT_FOUND: "Algún turno ya no existe. Recarga la página.",
  TABLE_NOT_FOUND: "Alguna mesa ya no existe. Recarga la página.",
};

function toError(error: unknown): string {
  if (error instanceof ZodError) return firstZodMessage(error);
  if (error instanceof OnboardingError || error instanceof FloorPlanError) return error.userMessage;
  const code = error instanceof Error ? error.message : "";
  if (ERRORS[code]) return ERRORS[code];
  console.error("[onboarding]", error);
  return "No se pudo guardar. Inténtalo de nuevo.";
}

async function withVenue(venueId: string, fn: () => Promise<void>): Promise<WizardResult> {
  try {
    await requireSettingsEditor(venueId);
    await fn();
    const data = await getWizardData(venueId);
    if (!data) return { ok: false, error: "Local no encontrado." };
    revalidatePath("/dashboard", "layout");
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toError(error) };
  }
}

/** Tras crear un local: la sesión debe ver la nueva membresía y el panel abrir ese local. */
async function activateNewVenue(venueId: string) {
  await unstable_update({});
  const cookieStore = await cookies();
  cookieStore.set("activeVenueId", venueId, { path: "/", sameSite: "lax" });
}

/** Paso 1 sin local todavía (o con local): comprueba permisos según el caso. */
async function startStep(
  venueId: string | null,
  run: (userId: string) => Promise<{ venueId: string; created: boolean }>,
): Promise<WizardResult> {
  try {
    const session = await requireAuth();
    if (venueId) await requireSettingsEditor(venueId);
    else if (session.user.memberships.length > 0) {
      return { ok: false, error: "Ya tienes un local: recarga la página para seguir con su configuración." };
    }
    const result = await run(session.user.id);
    if (result.created) await activateNewVenue(result.venueId);
    const data = await getWizardData(result.venueId);
    if (!data) return { ok: false, error: "Local no encontrado." };
    revalidatePath("/dashboard", "layout");
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toError(error) };
  }
}

// --- Paso 1 -----------------------------------------------------------------

export async function searchPlacesAction(
  query: string,
  sessionToken: string,
): Promise<{ enabled: boolean; suggestions: PlaceSuggestion[] }> {
  await requireAuth();
  if (!hasServerMapsKey()) return { enabled: false, suggestions: [] };
  const token = /^[A-Za-z0-9-]{8,64}$/.test(sessionToken) ? sessionToken : undefined;
  const suggestions = await autocompletePlaces(String(query ?? "").slice(0, 120), { sessionToken: token });
  return { enabled: true, suggestions: suggestions.slice(0, 6) };
}

export async function importPlaceAction(venueId: string | null, placeId: string, sessionToken: string) {
  return startStep(venueId, (userId) =>
    importGoogleBasics({
      userId,
      venueId,
      placeId,
      sessionToken: /^[A-Za-z0-9-]{8,64}$/.test(sessionToken) ? sessionToken : undefined,
    }),
  );
}

export async function saveManualBasicsAction(venueId: string | null, basics: BasicsInput) {
  return startStep(venueId, (userId) => saveManualBasics({ userId, venueId, basics }));
}

// --- Pasos 2–6 ----------------------------------------------------------------

export async function saveDetailsAction(venueId: string, input: DetailsInput) {
  return withVenue(venueId, () => saveDetailsStep(venueId, input));
}

export async function saveFloorAction(venueId: string, input: FloorStepInput) {
  return withVenue(venueId, () => saveFloorStep(venueId, input));
}

export async function keepFloorAction(venueId: string) {
  return withVenue(venueId, () => keepCurrentFloor(venueId));
}

export async function saveRulesAction(venueId: string, input: RulesStepInput) {
  return withVenue(venueId, () => saveRulesStep(venueId, input));
}

export async function saveWidgetStepAction(venueId: string, input: WidgetStepInput) {
  return withVenue(venueId, () => saveWidgetStep(venueId, input));
}

export async function completeOnboardingAction(venueId: string) {
  return withVenue(venueId, () => completeOnboarding(venueId));
}

export async function goToStepAction(venueId: string, step: string) {
  if (!isOnboardingStep(step)) return { ok: false as const, error: "Paso no válido." };
  return withVenue(venueId, () => goToStep(venueId, step));
}

export async function getLaunchKitAction(venueId: string): Promise<LaunchKit | null> {
  await requireSettingsEditor(venueId);
  const venue = await prisma.venue.findUnique({ where: { id: venueId }, select: { slug: true, primaryColor: true } });
  if (!venue) return null;
  return buildLaunchKit(appBaseUrl(), venue.slug, venue.primaryColor);
}

// --- Checklist y datos de ejemplo -------------------------------------------

async function simple(venueId: string, fn: () => Promise<string | void>): Promise<SimpleResult> {
  try {
    await requireSettingsEditor(venueId);
    const message = await fn();
    revalidatePath("/dashboard", "layout");
    return { ok: true, message: message || undefined };
  } catch (error) {
    return { ok: false, error: toError(error) };
  }
}

export async function setChecklistItemAction(venueId: string, item: ChecklistItemId, done: boolean) {
  return simple(venueId, () => setChecklistItem(venueId, item, done));
}

export async function dismissChecklistAction(venueId: string, dismissed: boolean) {
  return simple(venueId, () => setChecklistDismissed(venueId, dismissed));
}

export async function createSampleDataAction(venueId: string) {
  return simple(venueId, async () => {
    const r = await createSampleData(venueId);
    return `Creadas ${r.reservations} reservas y ${r.guests} clientes de ejemplo.`;
  });
}

export async function deleteSampleDataAction(venueId: string) {
  return simple(venueId, async () => {
    const r = await deleteSampleData(venueId);
    return `Borradas ${r.reservations} reservas y ${r.guests} clientes de ejemplo.`;
  });
}

// --- Super admin ----------------------------------------------------------------

export type AdminCreateState =
  | null
  | { ok: false; error: string }
  | { ok: true; venueId: string; venueName: string; invited: string | null; emailSent: boolean; inviteError: string | null };

export async function createVenueForClientAction(
  _prev: AdminCreateState,
  formData: FormData,
): Promise<AdminCreateState> {
  const session = await requireAuth();
  if (!session.user.isSuperAdmin) return { ok: false, error: "Solo un super admin puede crear locales para clientes." };
  const venueName = String(formData.get("venueName") ?? "").trim();
  const ownerEmail = String(formData.get("ownerEmail") ?? "").trim();
  if (ownerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
    return { ok: false, error: "El email del cliente no es válido." };
  }
  try {
    const { venue, invitation } = await createVenueForClient({
      adminId: session.user.id,
      venueName,
      ownerEmail: ownerEmail || null,
    });
    revalidatePath("/dashboard/admin");
    return {
      ok: true,
      venueId: venue.id,
      venueName: venue.name,
      invited: ownerEmail || null,
      emailSent: invitation?.ok ? invitation.emailSent : false,
      inviteError: invitation && !invitation.ok ? invitation.message : null,
    };
  } catch (error) {
    return { ok: false, error: toError(error) };
  }
}

/** Abre el asistente de un local como super admin. */
export async function openVenueWizardAction(venueId: string) {
  const session = await requireAuth();
  if (!session.user.isSuperAdmin) redirect("/dashboard");
  const cookieStore = await cookies();
  cookieStore.set("activeVenueId", venueId, { path: "/", sameSite: "lax" });
  redirect(`/onboarding?venue=${encodeURIComponent(venueId)}`);
}
