"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireVenueAccess } from "@/lib/auth";
import { requireSettingsEditor } from "@/lib/settings-access";
import { TEMPLATE_TYPES } from "@/domain/communications/catalog";
import { DEFAULT_COMMUNICATION_SETTINGS } from "@/domain/communications/rules";

export type CommunicationsActionResult = { ok: true } | { ok: false; error: string };

const imageUrlSchema = z
  .string()
  .max(500)
  .regex(/^(\/api\/uploads\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(png|jpg|webp|gif)|https:\/\/\S+)$/, {
    message: "URL de imagen no válida",
  })
  .nullable();

const templateSchema = z.object({
  venueId: z.string().min(1),
  type: z.enum(TEMPLATE_TYPES),
  enabled: z.boolean(),
  subject: z.string().max(200, "El asunto es demasiado largo").nullable(),
  body: z.string().max(10000, "El texto es demasiado largo").nullable(),
  imageUrl: imageUrlSchema,
});

const settingsSchema = z.object({
  venueId: z.string().min(1),
  requiresManualValidation: z.boolean(),
  groupRequestMinPartySize: z.number().int().min(2).max(500).nullable(),
  reconfirmationEnabled: z.boolean(),
  reconfirmationDaysBefore: z.number().int().min(1, "Mínimo 1 día").max(30, "Máximo 30 días"),
});

export async function getCommunicationsData(venueId: string) {
  await requireVenueAccess(venueId);
  const [templates, settings] = await Promise.all([
    prisma.venueEmailTemplate.findMany({ where: { venueId } }),
    prisma.venueCommunicationSettings.findUnique({ where: { venueId } }),
  ]);
  return {
    templates: templates.map((t) => ({
      type: t.type,
      enabled: t.enabled,
      subject: t.subject,
      body: t.body,
      imageUrl: t.imageUrl,
    })),
    settings: settings
      ? {
          requiresManualValidation: settings.requiresManualValidation,
          groupRequestMinPartySize: settings.groupRequestMinPartySize,
          reconfirmationEnabled: settings.reconfirmationEnabled,
          reconfirmationDaysBefore: settings.reconfirmationDaysBefore,
        }
      : DEFAULT_COMMUNICATION_SETTINGS,
  };
}

export async function saveEmailTemplate(
  input: z.input<typeof templateSchema>,
): Promise<CommunicationsActionResult> {
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const { venueId, type, ...data } = parsed.data;
  await requireSettingsEditor(venueId);

  const values = {
    enabled: data.enabled,
    subject: data.subject?.trim() || null,
    body: data.body?.trim() || null,
    imageUrl: data.imageUrl,
  };
  await prisma.venueEmailTemplate.upsert({
    where: { venueId_type: { venueId, type } },
    create: { venueId, type, ...values },
    update: values,
  });
  revalidatePath("/dashboard/settings");
  return { ok: true };
}

export async function saveCommunicationSettings(
  input: z.input<typeof settingsSchema>,
): Promise<CommunicationsActionResult> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const { venueId, ...data } = parsed.data;
  await requireSettingsEditor(venueId);

  await prisma.venueCommunicationSettings.upsert({
    where: { venueId },
    create: { venueId, ...data },
    update: data,
  });
  revalidatePath("/dashboard/settings");
  return { ok: true };
}
