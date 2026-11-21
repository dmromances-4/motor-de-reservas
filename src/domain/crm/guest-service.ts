import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { ConsentSource, Prisma } from "@/generated/prisma/client";
import { consentChangeData, hasMarketingConsent, CONSENT_SOURCE_LABELS } from "./consent";
import {
  aggregateReservationCounts,
  buildGuestListWhere,
  buildGuestOrderBy,
  type GuestListFilters,
  type GuestListParams,
} from "./guest-list";
import { normalizeEmail, normalizePhone } from "./guest-normalize";
import {
  collectLookupKeys,
  MAX_IMPORT_ROWS,
  planImport,
  type ExistingGuestKey,
  type ImportRecord,
} from "./guest-import";
import { ensureTagsByName } from "./tag-service";
import { serializeCsv } from "./csv";
import { consentEvent } from "./guest-events";
import { GUEST_LANGUAGES } from "./languages";
import { parsePreferences, ALLERGENS } from "./preferences";

export class GuestError extends Error {}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const optionalDate = () =>
  z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Fecha no válida")
    .transform((v) => (v ? new Date(`${v}T00:00:00.000Z`) : null));

export const guestInputSchema = z.object({
  firstName: z.string().trim().min(1, "El nombre es obligatorio").max(100),
  lastName: optionalText(100),
  email: optionalText(200).refine(
    (v) => v == null || z.email().safeParse(v).success,
    "Email no válido",
  ),
  phone: optionalText(40),
  company: optionalText(150),
  notes: optionalText(2000),
  allergies: optionalText(500),
  preferredLanguage: z
    .enum(GUEST_LANGUAGES)
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  /** "YYYY-MM-DD" o vacío. */
  birthday: optionalDate(),
  anniversary: optionalDate(),
  isVip: z.boolean().default(false),
  marketingEmail: z.boolean().default(false),
  marketingSms: z.boolean().default(false),
  marketingWhatsapp: z.boolean().default(false),
  tagIds: z.array(z.string()).max(50).default([]),
});
export type GuestInput = z.input<typeof guestInputSchema>;

/** Comprueba que no exista otro cliente del local con el mismo email/teléfono normalizado. */
async function assertNoDuplicate(
  venueId: string,
  email: string | null,
  phone: string | null,
  excludeId?: string,
) {
  const e = normalizeEmail(email);
  const p = normalizePhone(phone);
  if (!e && !p) return;
  const candidates = await prisma.guest.findMany({
    where: {
      venueId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: [
        ...(e ? [{ email: { equals: e, mode: "insensitive" as const } }] : []),
        ...(p ? [{ phone: { not: null } }] : []),
      ],
    },
    select: { id: true, email: true, phone: true, firstName: true, lastName: true },
  });
  const dup = candidates.find(
    (c) => (e && normalizeEmail(c.email) === e) || (p && normalizePhone(c.phone) === p),
  );
  if (dup) {
    throw new GuestError(
      `Ya existe un cliente con ese email o teléfono: ${dup.firstName} ${dup.lastName ?? ""}`.trim(),
    );
  }
}

async function validTagIds(venueId: string, tagIds: string[]) {
  if (!tagIds.length) return [];
  const tags = await prisma.guestTag.findMany({
    where: { venueId, autoRule: null, id: { in: [...new Set(tagIds)] } },
    select: { id: true },
  });
  return tags.map((t) => t.id);
}

export async function createGuest(venueId: string, input: GuestInput, actorName?: string | null) {
  const data = guestInputSchema.parse(input);
  await assertNoDuplicate(venueId, data.email, data.phone);
  const tagIds = await validTagIds(venueId, data.tagIds);
  const consent = consentChangeData(null, data, "MANUAL");
  return prisma.guest.create({
    data: {
      venueId,
      firstName: data.firstName,
      lastName: data.lastName,
      email: normalizeEmail(data.email),
      phone: normalizePhone(data.phone) ?? data.phone,
      company: data.company,
      notes: data.notes,
      allergies: data.allergies,
      preferredLanguage: data.preferredLanguage,
      birthday: data.birthday,
      anniversary: data.anniversary,
      isVip: data.isVip,
      ...consent,
      tagAssignments: { create: tagIds.map((tagId) => ({ tagId })) },
      events: eventCreate(consentEvent(null, consent, actorName)),
    },
  });
}

function eventCreate(ev: ReturnType<typeof consentEvent>) {
  return ev ? { create: [ev] } : undefined;
}

/**
 * Actualiza la ficha. Las etiquetas del formulario son las manuales: las
 * asignaciones automáticas (source = AUTO) se conservan.
 */
export async function updateGuestProfile(
  venueId: string,
  guestId: string,
  input: GuestInput,
  actorName?: string | null,
) {
  const data = guestInputSchema.parse(input);
  const current = await prisma.guest.findFirst({ where: { id: guestId, venueId } });
  if (!current) throw new GuestError("Cliente no encontrado");
  if (current.anonymizedAt) throw new GuestError("El cliente está anonimizado y no se puede editar");
  await assertNoDuplicate(venueId, data.email, data.phone, guestId);
  const tagIds = await validTagIds(venueId, data.tagIds);
  const consent = consentChangeData(current, data, "MANUAL");
  await prisma.$transaction([
    prisma.guest.update({
      where: { id: guestId },
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        email: normalizeEmail(data.email),
        phone: normalizePhone(data.phone) ?? data.phone,
        company: data.company,
        notes: data.notes,
        allergies: data.allergies,
        preferredLanguage: data.preferredLanguage,
        birthday: data.birthday,
        anniversary: data.anniversary,
        isVip: data.isVip,
        ...consent,
        events: eventCreate(consentEvent(current, consent, actorName)),
      },
    }),
    prisma.guestTagAssignment.deleteMany({
      where: { guestId, source: "MANUAL", tagId: { notIn: tagIds } },
    }),
    prisma.guestTagAssignment.createMany({
      data: tagIds.map((tagId) => ({ guestId, tagId })),
      skipDuplicates: true,
    }),
  ]);
}

/**
 * Borra un cliente. Las reservas y la lista de espera referencian al cliente
 * sin borrado en cascada (historial operativo), así que se impide el borrado
 * si existen.
 */
export async function deleteGuest(venueId: string, guestId: string) {
  const guest = await prisma.guest.findFirst({
    where: { id: guestId, venueId },
    include: { _count: { select: { reservations: true, waitlistEntries: true } } },
  });
  if (!guest) throw new GuestError("Cliente no encontrado");
  if (guest._count.reservations > 0 || guest._count.waitlistEntries > 0) {
    throw new GuestError(
      `No se puede borrar: tiene ${guest._count.reservations} reserva(s) en el historial`,
    );
  }
  await prisma.guest.delete({ where: { id: guestId } });
}

const listInclude = {
  tagAssignments: { include: { tag: true } },
} satisfies Prisma.GuestInclude;

export async function listGuests(venueId: string, params: GuestListParams) {
  const where = buildGuestListWhere(venueId, params);
  const [total, guests] = await Promise.all([
    prisma.guest.count({ where }),
    prisma.guest.findMany({
      where,
      include: listInclude,
      orderBy: buildGuestOrderBy(params.sort, params.dir),
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
  ]);
  const counts = await reservationCounts(guests.map((g) => g.id));
  return {
    total,
    guests: guests.map((g) => ({
      ...g,
      tags: g.tagAssignments
        .map((a) => ({ ...a.tag, source: a.source, reason: a.reason }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      allergyLabels: allergyLabels(g),
      reservationCount: counts.get(g.id)?.reservations ?? 0,
      noShowCount: counts.get(g.id)?.noShows ?? 0,
    })),
  };
}

function allergyLabels(g: { preferences: unknown; allergies: string | null }): string[] {
  const p = parsePreferences(g.preferences);
  const labels: string[] = p.allergens.map((a) => ALLERGENS[a]);
  if (g.allergies?.trim()) labels.push(g.allergies.trim());
  return labels;
}

/** Contadores calculados desde Reservation (índice guestId+status). */
export async function reservationCounts(guestIds: string[]) {
  if (!guestIds.length) return new Map<string, { reservations: number; noShows: number }>();
  const rows = await prisma.reservation.groupBy({
    by: ["guestId", "status"],
    where: { guestId: { in: guestIds } },
    _count: { _all: true },
  });
  return aggregateReservationCounts(rows);
}

export const EXPORT_HEADERS = [
  "Nombre",
  "Apellidos",
  "Teléfono",
  "Email",
  "Empresa",
  "Comunicaciones",
  "Fecha consentimiento",
  "Origen consentimiento",
  "Reservas",
  "Visitas",
  "No shows",
  "Última visita",
  "Gasto (€)",
  "Etiquetas",
  "Notas",
  "Alergias",
  "Alta",
];

export const MAX_EXPORT_ROWS = 50000;

export async function exportGuestsCsv(venueId: string, filters: GuestListFilters) {
  const where = buildGuestListWhere(venueId, filters);
  const guests = await prisma.guest.findMany({
    where,
    include: listInclude,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: MAX_EXPORT_ROWS,
  });
  const counts = new Map<string, { reservations: number; noShows: number }>();
  for (let i = 0; i < guests.length; i += 1000) {
    const part = await reservationCounts(guests.slice(i, i + 1000).map((g) => g.id));
    part.forEach((v, k) => counts.set(k, v));
  }
  const rows = guests.map((g) => [
    g.firstName,
    g.lastName,
    g.phone,
    g.email,
    g.company,
    hasMarketingConsent(g) ? "Sí" : "No",
    g.marketingConsentAt ? g.marketingConsentAt.toISOString().slice(0, 10) : "",
    g.marketingConsentSource ? CONSENT_SOURCE_LABELS[g.marketingConsentSource] : "",
    counts.get(g.id)?.reservations ?? 0,
    g.visitCount,
    counts.get(g.id)?.noShows ?? 0,
    g.lastVisitAt ? g.lastVisitAt.toISOString().slice(0, 10) : "",
    (g.lifetimeSpendCents / 100).toFixed(2).replace(".", ","),
    g.tagAssignments.map((a) => a.tag.name).join(", "),
    g.notes,
    allergyLabels(g).join(", "),
    g.createdAt.toISOString().slice(0, 10),
  ]);
  return serializeCsv([EXPORT_HEADERS, ...rows]);
}

async function loadExistingKeys(venueId: string): Promise<ExistingGuestKey[]> {
  return prisma.guest.findMany({
    where: { venueId, OR: [{ email: { not: null } }, { phone: { not: null } }] },
    select: { id: true, email: true, phone: true },
  });
}

/** Para la vista previa: devuelve los clientes del local que coinciden con las claves del fichero. */
export async function findExistingForImport(
  venueId: string,
  keys: { emails: string[]; phones: string[] },
): Promise<ExistingGuestKey[]> {
  const emails = new Set(keys.emails);
  const phones = new Set(keys.phones);
  const all = await loadExistingKeys(venueId);
  return all.filter((g) => {
    const e = normalizeEmail(g.email);
    const p = normalizePhone(g.phone);
    return (e && emails.has(e)) || (p && phones.has(p));
  });
}

export type ImportResult = {
  created: number;
  updated: number;
  mergedInFile: number;
  errors: Array<{ line: number; message: string }>;
};

/** Ejecuta un lote de importación (se recomienda ≤ 500 filas por llamada). */
export async function importGuests(
  venueId: string,
  records: ImportRecord[],
  source: ConsentSource = "IMPORT",
): Promise<ImportResult> {
  if (records.length > MAX_IMPORT_ROWS) {
    throw new GuestError(`Máximo ${MAX_IMPORT_ROWS} filas por importación`);
  }
  const existing = await findExistingForImport(venueId, collectLookupKeys(records));
  const plan = planImport(records, existing);
  const result: ImportResult = {
    created: 0,
    updated: 0,
    mergedInFile: plan.summary.mergedInFile,
    errors: [],
  };

  const allTagNames = plan.entries.flatMap((e) => (e.action === "error" ? [] : e.record.tags ?? []));
  const tagMap = allTagNames.length ? await ensureTagsByName(venueId, allTagNames) : new Map();
  const tagIdsFor = (names?: string[]) =>
    [...new Set((names ?? []).map((n) => tagMap.get(n.toLowerCase())).filter(Boolean) as string[])];

  const consentFlags = (c: boolean | null | undefined) =>
    c == null ? {} : { marketingEmail: c, marketingSms: c, marketingWhatsapp: c };

  for (const entry of plan.entries) {
    if (entry.action === "error") {
      result.errors.push({ line: entry.line, message: entry.message });
      continue;
    }
    const r = entry.record;
    try {
      if (entry.action === "create") {
        await prisma.guest.create({
          data: {
            venueId,
            firstName: r.firstName ?? "Cliente",
            lastName: r.lastName ?? null,
            email: r.emailNormalized,
            phone: r.phoneNormalized,
            company: r.company ?? null,
            notes: r.notes ?? null,
            allergies: r.allergies ?? null,
            ...consentChangeData(null, consentFlags(r.consent), source),
            events: eventCreate(
              consentEvent(null, { ...consentFlags(r.consent), marketingConsentSource: source }),
            ),
            tagAssignments: { create: tagIdsFor(r.tags).map((tagId) => ({ tagId })) },
          },
        });
        result.created++;
      } else {
        const current = await prisma.guest.findFirst({ where: { id: entry.guestId, venueId } });
        if (!current) throw new Error("Cliente no encontrado");
        await prisma.guest.update({
          where: { id: current.id },
          data: {
            ...(r.firstName ? { firstName: r.firstName } : {}),
            ...(r.lastName ? { lastName: r.lastName } : {}),
            ...(r.emailNormalized && !current.email ? { email: r.emailNormalized } : {}),
            ...(r.phoneNormalized && !current.phone ? { phone: r.phoneNormalized } : {}),
            ...(r.company ? { company: r.company } : {}),
            ...(r.notes ? { notes: r.notes } : {}),
            ...(r.allergies ? { allergies: r.allergies } : {}),
            ...consentChangeData(current, consentFlags(r.consent), source),
            events: eventCreate(
              consentEvent(current, { ...consentFlags(r.consent), marketingConsentSource: source }),
            ),
          },
        });
        const tagIds = tagIdsFor(r.tags);
        if (tagIds.length) {
          await prisma.guestTagAssignment.createMany({
            data: tagIds.map((tagId) => ({ guestId: current.id, tagId })),
            skipDuplicates: true,
          });
        }
        result.updated++;
      }
    } catch (e) {
      result.errors.push({
        line: r.line,
        message: e instanceof Error ? e.message : "Error desconocido",
      });
    }
  }
  return result;
}
