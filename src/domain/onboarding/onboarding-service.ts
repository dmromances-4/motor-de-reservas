/**
 * Asistente de alta y checklist "Primeros pasos" (lectura/escritura en base).
 * Reutiliza los dominios existentes: create-venue (alta), schedules-db
 * (turnos), floor-plan-service (sala), booking-rules-db (reglas), widget
 * (personalización) y team-service (invitar al dueño).
 */
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { createVenueForUser, buildVenueCreateInput, resolveUniqueVenueSlug } from "@/domain/venue/create-venue";
import { createService, deleteService } from "@/domain/venue/schedules-db";
import { SERVICE_COLORS } from "@/domain/venue/schedules";
import { getAvailabilityRules, updateAvailabilityRules } from "@/domain/venue/booking-rules-db";
import { profileGaps } from "@/domain/venue/profile";
import { getWidgetConfig, saveWidgetConfig } from "@/domain/widget/service";
import { getFloorLayout, saveFloorLayout } from "@/domain/floor-plan/floor-plan-service";
import type { ServiceProposal } from "@/domain/venue/opening-hours";
import { inviteMember } from "@/domain/team/team-service";
import {
  fetchImportedProfile,
  importProfilePhotos,
  venueDataFromProfile,
} from "@/domain/integrations/google-import-service";
import { connectIntegration, markIntegrationSynced } from "@/domain/integrations/connection-service";
import {
  basicsSchema,
  detailsSchema,
  parseFloorStep,
  parseDraft,
  readableTextOn,
  rulesStepSchema,
  widgetStepSchema,
  type BasicsInput,
  type DetailsInput,
  type FloorStepInput,
  type OnboardingDraft,
  type RulesStepInput,
  type WidgetStepInput,
} from "./wizard-schemas";
import { completeStep, isOnboardingStep, type OnboardingStep } from "./steps";
import { buildQuickFloorLayout, groupsFromTables, summarizeGroups } from "./quick-floor";
import {
  buildChecklist,
  CHECKLIST_ITEMS,
  checklistProgress,
  MANUAL_CHECKLIST_ITEMS,
  shouldShowChecklist,
  type ChecklistItemId,
} from "./checklist";
import {
  buildSampleGuests,
  buildSampleReservations,
  parseSampleDataRef,
  SAMPLE_NOTE,
  type SampleDataRef,
} from "./sample-data";

export class OnboardingError extends Error {
  constructor(
    public code: string,
    public userMessage: string,
  ) {
    super(code);
  }
}

// ---------------------------------------------------------------------------
// Estado del asistente

async function ensureOnboarding(venueId: string) {
  return prisma.venueOnboarding.upsert({
    where: { venueId },
    create: { venueId },
    update: {},
  });
}

async function markStepDone(venueId: string, step: OnboardingStep, draftPatch?: Partial<OnboardingDraft>) {
  const row = await ensureOnboarding(venueId);
  const current = isOnboardingStep(row.currentStep) ? row.currentStep : "google";
  const next = completeStep({ currentStep: current, completedSteps: row.completedSteps }, step);
  const draft = draftPatch ? { ...parseDraft(row.draft), ...draftPatch } : undefined;
  return prisma.venueOnboarding.update({
    where: { venueId },
    data: {
      currentStep: next.currentStep,
      completedSteps: next.completedSteps,
      ...(draft ? { draft: draft as Prisma.InputJsonValue } : {}),
    },
  });
}

/** Lo que necesita la UI del asistente para pintar cualquier paso. */
export async function getWizardData(venueId: string) {
  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    include: {
      onboarding: true,
      communicationSettings: { select: { requiresManualValidation: true } },
      services: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: { schedules: { where: { isActive: true }, orderBy: { dayOfWeek: "asc" } } },
      },
      zones: {
        orderBy: { sortOrder: "asc" },
        include: {
          tables: { select: { maxCapacity: true } },
          _count: { select: { elements: true, combinations: true } },
        },
      },
    },
  });
  if (!venue) return null;
  const onboarding = venue.onboarding ?? (await ensureOnboarding(venueId));
  const tables = venue.zones.flatMap((z) => z.tables);
  const services: ServiceProposal[] = venue.services.map((s) => ({
    name: s.name,
    durationMinutes: s.durationMinutes,
    days: s.schedules.map((d) => ({ dayOfWeek: d.dayOfWeek, openTime: d.openTime, closeTime: d.closeTime })),
  }));
  const durations = venue.services.map((s) => s.durationMinutes);
  return {
    venue: {
      id: venue.id,
      name: venue.name,
      slug: venue.slug,
      address: venue.address,
      city: venue.city,
      postalCode: venue.postalCode,
      phone: venue.phone,
      websiteUrl: venue.websiteUrl,
      description: venue.description,
      cuisineTypes: venue.cuisineTypes,
      establishmentTypes: venue.establishmentTypes,
      averageTicketRange: venue.averageTicketRange as string | null,
      coverImageUrl: venue.coverImageUrl,
      galleryUrls: venue.galleryUrls,
      averageRating: venue.averageRating,
      reviewCount: venue.reviewCount,
      googlePlaceId: venue.googlePlaceId,
      primaryColor: venue.primaryColor,
      logoUrl: venue.logoUrl,
      capacityMode: venue.capacityMode,
      totalCapacity: venue.totalCapacity,
    },
    onboarding: {
      currentStep: (isOnboardingStep(onboarding.currentStep) ? onboarding.currentStep : "google") as OnboardingStep,
      completedSteps: onboarding.completedSteps,
      draft: parseDraft(onboarding.draft),
      completedAt: onboarding.completedAt?.toISOString() ?? null,
    },
    services,
    floor: {
      zoneName: venue.zones[0]?.name ?? "Sala",
      groups: groupsFromTables(tables),
      tableCount: tables.length,
      /** Plano retocado en el editor (varias zonas, elementos o combinaciones). */
      hasCustomLayout:
        venue.zones.length > 1 || venue.zones.some((z) => z._count.elements > 0 || z._count.combinations > 0),
    },
    rules: {
      durationMinutes: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 90,
      minAdvanceMinutes: venue.minAdvanceMinutes,
      maxAdvanceDays: venue.maxAdvanceDays,
      maxOnlinePartySize: venue.maxOnlinePartySize ?? Math.min(venue.maxPartySize, 8),
      requiresManualValidation: venue.communicationSettings?.requiresManualValidation ?? false,
    },
  };
}
export type WizardData = NonNullable<Awaited<ReturnType<typeof getWizardData>>>;

// ---------------------------------------------------------------------------
// Paso 1: alta (manual o desde Google)

type StartResult = { venueId: string; created: boolean };

async function createOrUpdateBasics(
  userId: string,
  venueId: string | null,
  basics: ReturnType<typeof basicsSchema.parse>,
): Promise<StartResult> {
  if (venueId) {
    await prisma.venue.update({
      where: { id: venueId },
      data: {
        name: basics.name,
        address: basics.address,
        city: basics.city,
        postalCode: basics.postalCode,
        phone: basics.phone,
      },
    });
    return { venueId, created: false };
  }
  const result = await createVenueForUser({
    userId,
    venueName: basics.name,
    options: { basics },
  });
  if (!result.ok) {
    const messages: Record<string, string> = {
      USER_NOT_FOUND: "No se ha encontrado tu usuario. Vuelve a iniciar sesión.",
      NOT_STAFF: "Solo las cuentas de restaurante pueden crear un local.",
      ALREADY_HAS_VENUE: "Ya tienes un local: recarga la página para seguir con su configuración.",
    };
    throw new OnboardingError(result.error, messages[result.error] ?? "No se pudo crear el local.");
  }
  return { venueId: result.venue.id, created: true };
}

/** Alta manual: nombre, dirección y teléfono (se completa en el paso 2). */
export async function saveManualBasics(input: { userId: string; venueId: string | null; basics: BasicsInput }) {
  const basics = basicsSchema.parse(input.basics);
  const result = await createOrUpdateBasics(input.userId, input.venueId, basics);
  await markStepDone(result.venueId, "google", { source: "manual" });
  return result;
}

/**
 * Alta desde Google: trae la ficha, copia las fotos, propone los turnos a
 * partir de los horarios y deja todo listo para revisar en el paso 2.
 */
export async function importGoogleBasics(input: {
  userId: string;
  venueId: string | null;
  placeId: string;
  sessionToken?: string;
}) {
  const profile = await fetchImportedProfile(input.placeId, input.sessionToken);
  if (!profile) {
    throw new OnboardingError(
      "PLACE_NOT_FOUND",
      "No hemos podido traer los datos de Google. Prueba otra vez o continúa con el alta manual.",
    );
  }
  if (profile.permanentlyClosed) {
    throw new OnboardingError("PLACE_CLOSED", "Google indica que este local está cerrado definitivamente.");
  }
  const result = await createOrUpdateBasics(input.userId, input.venueId, {
    name: profile.name.slice(0, 80),
    address: profile.address,
    city: profile.city,
    postalCode: profile.postalCode?.slice(0, 10) ?? null,
    phone: profile.phone?.slice(0, 30) ?? null,
  });
  const venueId = result.venueId;

  const photos = await importProfilePhotos(venueId, profile);
  await prisma.venue.update({
    where: { id: venueId },
    data: {
      ...venueDataFromProfile(profile),
      ...(photos.length ? { coverImageUrl: photos[0], galleryUrls: photos.slice(1) } : {}),
    },
  });
  await replaceServices(venueId, profile.services);
  await connectIntegration(venueId, "google_business", {
    externalId: profile.placeId,
    metadata: { name: profile.name, importedAt: new Date().toISOString() },
  });
  await markIntegrationSynced(venueId, "google_business");

  await markStepDone(venueId, "google", {
    source: "google",
    importedPhotos: photos,
    google: {
      placeId: profile.placeId,
      googleMapsUri: profile.googleMapsUri,
      rating: profile.rating,
      reviewCount: profile.reviewCount,
      weekdayText: profile.weekdayText,
      servicesFromGoogle: profile.servicesFromGoogle,
      photoAttributions: profile.photoAttributions,
      importedAt: new Date().toISOString(),
    },
  });
  return { ...result, photos: photos.length };
}

// ---------------------------------------------------------------------------
// Paso 2: ficha + turnos

/**
 * Sustituye los turnos por la propuesta. Los que tienen reservas se archivan
 * (deleteService) para no perder histórico.
 */
async function replaceServices(venueId: string, proposals: ServiceProposal[]) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.service.findMany({ where: { venueId }, select: { id: true } });
    for (const s of existing) await deleteService(venueId, s.id, tx);
    for (const [i, p] of proposals.entries()) {
      await createService(
        venueId,
        {
          name: p.name,
          durationMinutes: p.durationMinutes,
          color: SERVICE_COLORS[(i + 1) % SERVICE_COLORS.length],
          isActive: true,
        },
        p.days.map((d) => ({ ...d, isActive: true, lastBookingTime: null })),
        tx,
      );
    }
  });
}

export async function saveDetailsStep(venueId: string, input: DetailsInput) {
  const data = detailsSchema.parse(input);
  await prisma.venue.update({
    where: { id: venueId },
    data: {
      name: data.name,
      address: data.address,
      city: data.city,
      postalCode: data.postalCode,
      phone: data.phone,
      websiteUrl: data.websiteUrl,
      description: data.description,
      cuisineTypes: data.cuisineTypes,
      establishmentTypes: data.establishmentTypes,
      averageTicketRange: (data.averageTicketRange ?? null) as Prisma.VenueUpdateInput["averageTicketRange"],
      coverImageUrl: data.coverImageUrl,
      galleryUrls: data.galleryUrls,
    },
  });
  await replaceServices(venueId, data.services as ServiceProposal[]);
  await markStepDone(venueId, "details");
}

// ---------------------------------------------------------------------------
// Paso 3: sala rápida

export async function saveFloorStep(venueId: string, input: FloorStepInput) {
  const data = parseFloorStep(input);
  if (data.mode === "simple") {
    await prisma.venue.update({
      where: { id: venueId },
      data: { capacityMode: "simple", totalCapacity: data.totalCapacity },
    });
  } else {
    const layout = buildQuickFloorLayout({ zoneName: data.zoneName, groups: data.groups });
    // saveFloorLayout borra las zonas que no vienen: se conserva el id de la
    // primera zona para no perder su configuración si ya existía.
    const current = await getFloorLayout(venueId);
    if (current.zones[0]) layout.zones[0].id = current.zones[0].id;
    await saveFloorLayout(venueId, layout);
    const { seats } = summarizeGroups(data.groups);
    await prisma.venue.update({
      where: { id: venueId },
      data: { capacityMode: "tables", totalCapacity: Math.max(1, seats) },
    });
  }
  await markStepDone(venueId, "floor");
}

/** Conserva el plano que ya tenía el local (hecho en el editor) y sigue. */
export async function keepCurrentFloor(venueId: string) {
  const tables = await prisma.table.count({ where: { zone: { venueId } } });
  if (tables === 0) throw new OnboardingError("NO_TABLES", "Todavía no tienes mesas: crea la sala rápida o indica tu aforo.");
  await markStepDone(venueId, "floor");
}

// ---------------------------------------------------------------------------
// Paso 4: reglas

export async function saveRulesStep(venueId: string, input: RulesStepInput) {
  const data = rulesStepSchema.parse(input);
  const current = await getAvailabilityRules(venueId);
  if (!current) throw new OnboardingError("VENUE_NOT_FOUND", "Local no encontrado.");
  const maxPartySize = Math.max(current.maxPartySize, data.maxOnlinePartySize);
  await prisma.$transaction(async (tx) => {
    await updateAvailabilityRules(
      venueId,
      {
        capacityMode: current.capacityMode,
        totalCapacity: current.totalCapacity,
        slotIntervalMinutes: current.slotIntervalMinutes,
        bufferMinutes: current.bufferMinutes,
        maxPartySize,
        maxOnlinePartySize: data.maxOnlinePartySize,
        minAdvanceMinutes: data.minAdvanceMinutes,
        maxAdvanceDays: data.maxAdvanceDays,
        walkInReservedCovers: Math.min(current.walkInReservedCovers, Math.max(0, current.totalCapacity - 1)),
        waitlistEnabled: current.waitlistEnabled,
        durationRules: current.durationRules,
        services: current.services.map((s) => ({
          serviceId: s.serviceId,
          maxCoversPerService: s.maxCoversPerService,
          maxCoversPerSlot: s.maxCoversPerSlot,
          maxReservationsPerSlot: s.maxReservationsPerSlot,
        })),
        walkInTableIds: current.zones.flatMap((z) => z.tables.filter((t) => !t.onlineBookable).map((t) => t.id)),
      },
      tx,
    );
    await tx.service.updateMany({
      where: { venueId, isActive: true },
      data: { durationMinutes: data.durationMinutes },
    });
    await tx.venueCommunicationSettings.upsert({
      where: { venueId },
      create: { venueId, requiresManualValidation: data.requiresManualValidation },
      update: { requiresManualValidation: data.requiresManualValidation },
    });
  });
  await markStepDone(venueId, "rules");
}

// ---------------------------------------------------------------------------
// Paso 5: widget


export async function saveWidgetStep(venueId: string, input: WidgetStepInput) {
  const data = widgetStepSchema.parse(input);
  const current = await getWidgetConfig(venueId);
  if (!current) throw new OnboardingError("VENUE_NOT_FOUND", "Local no encontrado.");
  await saveWidgetConfig(venueId, {
    ...current,
    primaryColor: data.primaryColor,
    logoUrl: data.logoUrl,
    buttonTextColor: readableTextOn(data.primaryColor),
  });
  await markStepDone(venueId, "widget");
}

// ---------------------------------------------------------------------------
// Paso 6: fin

export async function completeOnboarding(venueId: string) {
  const row = await markStepDone(venueId, "done");
  if (!row.completedAt) {
    await prisma.venueOnboarding.update({ where: { venueId }, data: { completedAt: new Date(), currentStep: "done" } });
  }
}

/** Vuelve a un paso ya visitado (desde la barra de pasos). */
export async function goToStep(venueId: string, step: OnboardingStep) {
  await ensureOnboarding(venueId);
  await prisma.venueOnboarding.update({ where: { venueId }, data: { currentStep: step } });
}

/** ¿Hay que llevar al usuario al asistente? (local sin terminar de configurar). */
export async function pendingOnboardingFor(venueId: string): Promise<{ currentStep: OnboardingStep } | null> {
  const row = await prisma.venueOnboarding.findUnique({
    where: { venueId },
    select: { completedAt: true, currentStep: true },
  });
  if (!row || row.completedAt) return null;
  return { currentStep: isOnboardingStep(row.currentStep) ? row.currentStep : "google" };
}

// ---------------------------------------------------------------------------
// Checklist "Primeros pasos"

export async function getGettingStarted(venueId: string, now = new Date()) {
  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    select: {
      slug: true,
      createdAt: true,
      capacityMode: true,
      description: true,
      coverImageUrl: true,
      cuisineTypes: true,
      address: true,
      city: true,
      averageTicketRange: true,
      onboarding: true,
      communicationSettings: { select: { reconfirmationEnabled: true } },
      _count: { select: { memberships: true, invitations: { where: { acceptedAt: null, revokedAt: null } }, emailTemplates: true } },
    },
  });
  if (!venue) return null;
  const sample = parseSampleDataRef(venue.onboarding?.sampleData);
  const [tableCount, realReservations] = await Promise.all([
    prisma.table.count({ where: { zone: { venueId } } }),
    prisma.reservation.count({
      where: { venueId, ...(sample ? { id: { notIn: sample.reservationIds } } : {}) },
    }),
  ]);
  const items = buildChecklist(
    {
      profileGaps: profileGaps(venue),
      tableCount,
      capacityMode: venue.capacityMode,
      teamMembers: venue._count.memberships,
      pendingInvitations: venue._count.invitations,
      realReservations,
      // Ajustes de comunicación "de verdad": plantillas propias o reconfirmación activada
      // (el asistente crea la fila de ajustes solo para la validación manual).
      communicationsConfigured:
        Boolean(venue.communicationSettings?.reconfirmationEnabled) || venue._count.emailTemplates > 0,
      manualDone: venue.onboarding?.checklistDone ?? [],
    },
    venue.slug,
  );
  const progress = checklistProgress(items);
  const onboarding = venue.onboarding;
  return {
    items,
    progress,
    visible: shouldShowChecklist({
      hasOnboarding: Boolean(onboarding),
      dismissedAt: onboarding?.checklistDismissedAt ?? null,
      venueCreatedAt: venue.createdAt,
      allDone: progress.done === progress.total,
      now,
    }),
    dismissed: Boolean(onboarding?.checklistDismissedAt),
    wizardPending: Boolean(onboarding && !onboarding.completedAt),
    wizardStep: (onboarding && isOnboardingStep(onboarding.currentStep) ? onboarding.currentStep : null) as OnboardingStep | null,
    sampleData: sample ? { reservations: sample.reservationIds.length, guests: sample.guestIds.length } : null,
  };
}
export type GettingStartedData = NonNullable<Awaited<ReturnType<typeof getGettingStarted>>>;

export async function setChecklistItem(venueId: string, item: ChecklistItemId, done: boolean) {
  if (!(CHECKLIST_ITEMS as readonly string[]).includes(item) || !MANUAL_CHECKLIST_ITEMS.includes(item)) {
    throw new OnboardingError("INVALID_ITEM", "Ese paso se marca solo al completarlo.");
  }
  const row = await ensureOnboarding(venueId);
  const set = new Set(row.checklistDone);
  if (done) set.add(item);
  else set.delete(item);
  await prisma.venueOnboarding.update({ where: { venueId }, data: { checklistDone: [...set] } });
}

export async function setChecklistDismissed(venueId: string, dismissed: boolean) {
  await ensureOnboarding(venueId);
  await prisma.venueOnboarding.update({
    where: { venueId },
    data: { checklistDismissedAt: dismissed ? new Date() : null },
  });
}

/** ¿Ocultó el local la checklist "Primeros pasos"? (para ofrecer volver a mostrarla). */
export async function isChecklistDismissed(venueId: string): Promise<boolean> {
  const row = await prisma.venueOnboarding.findUnique({ where: { venueId }, select: { checklistDismissedAt: true } });
  return Boolean(row?.checklistDismissedAt);
}

// ---------------------------------------------------------------------------
// Datos de ejemplo

/**
 * Crea clientes (@demo.invalid, sin teléfono) y reservas de prueba sin enviar
 * ninguna comunicación. Son datos para explorar el panel: no pasan por el
 * motor de disponibilidad y se borran con `deleteSampleData`.
 */
export async function createSampleData(venueId: string, now = new Date()) {
  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    select: {
      timezone: true,
      maxPartySize: true,
      onboarding: { select: { sampleData: true } },
      services: {
        where: { isActive: true },
        select: { id: true, durationMinutes: true, schedules: { where: { isActive: true } } },
      },
    },
  });
  if (!venue) throw new OnboardingError("VENUE_NOT_FOUND", "Local no encontrado.");
  if (parseSampleDataRef(venue.onboarding?.sampleData)) {
    throw new OnboardingError("SAMPLE_EXISTS", "Ya tienes datos de ejemplo. Bórralos antes de crear otros.");
  }
  const schedules = venue.services.flatMap((s) =>
    s.schedules.map((d) => ({
      serviceId: s.id,
      durationMinutes: s.durationMinutes,
      dayOfWeek: d.dayOfWeek,
      openTime: d.openTime,
      closeTime: d.closeTime,
    })),
  );
  if (!schedules.length) {
    throw new OnboardingError("NO_SERVICES", "Configura al menos un turno con horario para crear reservas de ejemplo.");
  }
  const guests = buildSampleGuests();
  const reservations = buildSampleReservations({
    now,
    timeZone: venue.timezone,
    schedules,
    guests,
    maxPartySize: venue.maxPartySize,
  });

  const ref = await prisma.$transaction(async (tx) => {
    const guestIds = new Map<string, string>();
    for (const g of guests) {
      const created = await tx.guest.create({
        data: {
          venueId,
          firstName: g.firstName,
          lastName: g.lastName,
          email: g.email,
          phone: null,
          allergies: g.allergies,
          isVip: g.isVip,
          notes: "[Ejemplo] Cliente de prueba.",
        },
        select: { id: true },
      });
      guestIds.set(g.key, created.id);
    }
    const reservationIds: string[] = [];
    for (const r of reservations) {
      const created = await tx.reservation.create({
        data: {
          venueId,
          serviceId: r.serviceId,
          guestId: guestIds.get(r.guestKey)!,
          dateTime: r.dateTime,
          partySize: r.partySize,
          durationMinutes: r.durationMinutes,
          status: r.status,
          source: r.source,
          notes: SAMPLE_NOTE,
        },
        select: { id: true },
      });
      reservationIds.push(created.id);
    }
    const value: SampleDataRef = {
      guestIds: [...guestIds.values()],
      reservationIds,
      createdAt: now.toISOString(),
    };
    await tx.venueOnboarding.upsert({
      where: { venueId },
      create: { venueId, sampleData: value as Prisma.InputJsonValue },
      update: { sampleData: value as Prisma.InputJsonValue },
    });
    return value;
  });
  return { guests: ref.guestIds.length, reservations: ref.reservationIds.length };
}

export async function deleteSampleData(venueId: string) {
  const row = await prisma.venueOnboarding.findUnique({ where: { venueId }, select: { sampleData: true } });
  const ref = parseSampleDataRef(row?.sampleData);
  if (!ref) return { reservations: 0, guests: 0 };
  return prisma.$transaction(async (tx) => {
    const reservationIds = (
      await tx.reservation.findMany({ where: { venueId, id: { in: ref.reservationIds } }, select: { id: true } })
    ).map((r) => r.id);
    if (reservationIds.length) {
      // Mesas asignadas e historial de estados se borran en cascada.
      await tx.notificationLog.deleteMany({ where: { reservationId: { in: reservationIds } } });
      await tx.reservation.deleteMany({ where: { id: { in: reservationIds } } });
    }
    // Solo se borran los clientes de ejemplo que no tengan otras reservas (p. ej. si alguien
    // reutilizó uno para una reserva real).
    const guests = await tx.guest.findMany({
      where: { venueId, id: { in: ref.guestIds }, reservations: { none: {} } },
      select: { id: true },
    });
    const guestIds = guests.map((g) => g.id);
    if (guestIds.length) {
      // Etiquetas y notas se borran en cascada.
      await tx.guest.deleteMany({ where: { id: { in: guestIds } } });
    }
    await tx.venueOnboarding.update({ where: { venueId }, data: { sampleData: Prisma.DbNull } });
    return { reservations: reservationIds.length, guests: guestIds.length };
  });
}

// ---------------------------------------------------------------------------
// Super admin: local para un cliente

export async function createVenueForClient(input: {
  adminId: string;
  venueName: string;
  ownerEmail?: string | null;
}) {
  const basics = basicsSchema.parse({ name: input.venueName });
  const email = input.ownerEmail?.trim().toLowerCase() || null;
  const slug = await resolveUniqueVenueSlug(basics.name);
  const venue = await prisma.venue.create({
    data: buildVenueCreateInput(basics.name, slug, {
      onboarding: { createdById: input.adminId, pendingOwnerEmail: email },
    }) as Prisma.VenueCreateInput,
    select: { id: true, name: true, slug: true },
  });
  let invitation: Awaited<ReturnType<typeof inviteMember>> | null = null;
  if (email) {
    invitation = await inviteMember({ venueId: venue.id, email, role: "OWNER", invitedById: input.adminId });
  }
  return { venue, invitation };
}

export async function listVenuesForAdmin(limit = 50) {
  const venues = await prisma.venue.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      name: true,
      slug: true,
      city: true,
      createdAt: true,
      onboarding: { select: { completedAt: true, currentStep: true, pendingOwnerEmail: true } },
      memberships: { where: { role: "OWNER" }, select: { user: { select: { email: true } } }, take: 3 },
      _count: { select: { reservations: true } },
    },
  });
  return venues.map((v) => ({
    id: v.id,
    name: v.name,
    slug: v.slug,
    city: v.city,
    createdAt: v.createdAt.toISOString(),
    owners: v.memberships.map((m) => m.user.email),
    pendingOwnerEmail: v.onboarding?.pendingOwnerEmail ?? null,
    onboardingStep: v.onboarding ? (v.onboarding.completedAt ? "done" : v.onboarding.currentStep) : null,
    reservations: v._count.reservations,
  }));
}
