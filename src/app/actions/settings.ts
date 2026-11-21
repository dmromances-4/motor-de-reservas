"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSettingsEditor } from "@/lib/settings-access";
import {
  createAvailabilityBlock,
  createException,
  createService,
  deleteAvailabilityBlock,
  deleteException,
  deleteService,
  listCalendarEntries,
  reorderServices,
  saveWeeklySchedule,
  updateException,
  updateService,
} from "@/domain/venue/schedules-db";
import type { BlockInput, ExceptionInput, ScheduleDayInput, ServiceInput } from "@/domain/venue/schedules";
import { firstIssue } from "@/domain/venue/schedules";
import {
  updateAvailabilityRules,
  updatePolicies,
} from "@/domain/venue/booking-rules-db";
import type { AvailabilityRulesInput, PoliciesInput } from "@/domain/venue/booking-rules";
import { profileErrorMessage, updateVenueProfile, type VenueProfileInput } from "@/domain/venue/profile";
import { saveWidgetConfig } from "@/domain/widget/service";
import type { WidgetSettingsInput } from "@/domain/widget/config";
import { requireVenueAccess } from "@/lib/auth";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

const ERRORS: Record<string, string> = {
  FORBIDDEN: "Tu rol solo permite consultar los ajustes. Pide a un encargado o al propietario que haga el cambio.",
  UNAUTHORIZED: "Tu sesión ha caducado. Vuelve a iniciar sesión.",
  SERVICE_NOT_FOUND: "No se encuentra el servicio (¿lo ha borrado otra persona?).",
  EXCEPTION_NOT_FOUND: "No se encuentra la excepción.",
  BLOCK_NOT_FOUND: "No se encuentra el bloqueo.",
  TABLE_NOT_FOUND: "Alguna mesa ya no existe. Recarga la página.",
};

async function run<T>(
  venueId: string,
  paths: string[],
  fn: () => Promise<T>,
  zodMessage: (e: ZodError) => string = firstIssue,
): Promise<ActionResult<T>> {
  try {
    await requireSettingsEditor(venueId);
    const data = await fn();
    for (const p of paths) revalidatePath(p);
    return { ok: true, data };
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, error: zodMessage(error) };
    const code = error instanceof Error ? error.message : "";
    if (ERRORS[code]) return { ok: false, error: ERRORS[code] };
    console.error("[settings]", error);
    return { ok: false, error: "No se pudo guardar. Inténtalo de nuevo." };
  }
}

const SCHEDULES = "/dashboard/settings/schedules";

// --- Horarios y turnos -------------------------------------------------------

export async function createServiceAction(venueId: string, input: ServiceInput, days: ScheduleDayInput[]) {
  return run(venueId, [SCHEDULES], async () => {
    const service = await createService(venueId, input, days);
    return { id: service.id };
  });
}

export async function updateServiceAction(
  venueId: string,
  serviceId: string,
  input: ServiceInput,
  days: ScheduleDayInput[],
) {
  return run(venueId, [SCHEDULES], async () => {
    await prisma.$transaction(async (tx) => {
      await updateService(venueId, serviceId, input, tx);
      await saveWeeklySchedule(venueId, serviceId, days, tx);
    });
  });
}

export async function deleteServiceAction(venueId: string, serviceId: string) {
  return run(venueId, [SCHEDULES], () => deleteService(venueId, serviceId));
}

export async function reorderServicesAction(venueId: string, orderedIds: string[]) {
  return run(venueId, [SCHEDULES], () => reorderServices(venueId, orderedIds));
}

export async function saveExceptionAction(venueId: string, id: string | null, input: ExceptionInput) {
  return run(venueId, [SCHEDULES], async () => {
    const saved = id ? await updateException(venueId, id, input) : await createException(venueId, input);
    return { id: saved.id };
  });
}

export async function deleteExceptionAction(venueId: string, id: string) {
  return run(venueId, [SCHEDULES], () => deleteException(venueId, id));
}

export async function createBlockAction(venueId: string, input: BlockInput) {
  return run(venueId, [SCHEDULES], async () => {
    const venue = await prisma.venue.findUniqueOrThrow({ where: { id: venueId }, select: { timezone: true } });
    const block = await createAvailabilityBlock(venueId, venue.timezone, input);
    return { id: block.id };
  });
}

export async function deleteBlockAction(venueId: string, id: string) {
  return run(venueId, [SCHEDULES], () => deleteAvailabilityBlock(venueId, id));
}

/** Calendario: lectura (cualquier miembro del local, también HOST). */
export async function loadCalendarAction(venueId: string, from: string, to: string) {
  await requireVenueAccess(venueId);
  const { exceptions, blocks } = await listCalendarEntries(venueId, from, to);
  return {
    exceptions: exceptions.map((e) => ({
      id: e.id,
      date: e.date.toISOString().slice(0, 10),
      type: e.type,
      serviceId: e.serviceId,
      reason: e.reason,
      openTime: e.openTime,
      closeTime: e.closeTime,
      lastBookingTime: e.lastBookingTime,
      closesOnline: e.closesOnline,
    })),
    blocks: blocks.map((b) => ({
      id: b.id,
      serviceId: b.serviceId,
      reason: b.reason,
      startTime: b.startTime.toISOString(),
      endTime: b.endTime.toISOString(),
    })),
  };
}
export type CalendarData = Awaited<ReturnType<typeof loadCalendarAction>>;

// --- Disponibilidad, políticas, widget, perfil ---------------------------------

export async function saveAvailabilityRulesAction(venueId: string, input: AvailabilityRulesInput) {
  return run(venueId, ["/dashboard/settings/availability"], () => updateAvailabilityRules(venueId, input));
}

export async function savePoliciesAction(venueId: string, input: PoliciesInput) {
  return run(venueId, ["/dashboard/settings/policies"], () => updatePolicies(venueId, input));
}

export async function saveWidgetAction(venueId: string, input: WidgetSettingsInput) {
  return run(venueId, ["/dashboard/settings/widget"], () => saveWidgetConfig(venueId, input));
}

export async function saveProfileAction(venueId: string, input: VenueProfileInput) {
  return run(
    venueId,
    ["/dashboard/settings/profile", "/dashboard", "/explore"],
    () => updateVenueProfile(venueId, input),
    profileErrorMessage,
  );
}
