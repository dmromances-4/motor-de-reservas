import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import type { SegmentFilters } from "./segment-service";
import { normalizeTagColor, normalizeTagName } from "./guest-normalize";

/** Paleta sugerida para etiquetas nuevas. */
export const TAG_COLORS = [
  "#64748b",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
] as const;

/** Sustituye un nombre de etiqueta en los filtros de un segmento (sin distinguir mayúsculas). */
export function renameTagInFilters(
  filters: SegmentFilters,
  oldName: string,
  newName: string,
): SegmentFilters | null {
  if (!filters.tags?.length) return null;
  const lower = oldName.toLowerCase();
  if (!filters.tags.some((t) => t.toLowerCase() === lower)) return null;
  return {
    ...filters,
    tags: filters.tags.map((t) => (t.toLowerCase() === lower ? newName : t)),
  };
}

export class TagError extends Error {}

async function assertUniqueName(venueId: string, name: string, excludeId?: string) {
  const clash = await prisma.guestTag.findFirst({
    where: {
      venueId,
      name: { equals: name, mode: "insensitive" },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (clash) throw new TagError("Ya existe una etiqueta con ese nombre");
}

export async function createTag(venueId: string, rawName: string, rawColor?: string) {
  const name = normalizeTagName(rawName);
  if (!name) throw new TagError("El nombre es obligatorio");
  await assertUniqueName(venueId, name);
  return prisma.guestTag.create({
    data: { venueId, name, color: normalizeTagColor(rawColor) },
  });
}

export async function updateTag(
  venueId: string,
  tagId: string,
  data: { name?: string; color?: string },
) {
  const tag = await prisma.guestTag.findFirst({ where: { id: tagId, venueId } });
  if (!tag) throw new TagError("Etiqueta no encontrada");
  const name = data.name != null ? normalizeTagName(data.name) : tag.name;
  if (!name) throw new TagError("El nombre es obligatorio");
  if (name.toLowerCase() !== tag.name.toLowerCase()) {
    await assertUniqueName(venueId, name, tagId);
  }

  await prisma.$transaction(async (tx) => {
    await tx.guestTag.update({
      where: { id: tagId },
      data: {
        name,
        color: data.color != null ? normalizeTagColor(data.color, tag.color) : tag.color,
      },
    });
    // Los segmentos referencian etiquetas por nombre: mantenerlos al renombrar.
    if (name !== tag.name) {
      const segments = await tx.guestSegment.findMany({ where: { venueId } });
      for (const s of segments) {
        const next = renameTagInFilters(s.filters as SegmentFilters, tag.name, name);
        if (next) {
          await tx.guestSegment.update({
            where: { id: s.id },
            data: { filters: next as Prisma.InputJsonValue },
          });
        }
      }
    }
  });
}

export async function deleteTag(venueId: string, tagId: string) {
  const tag = await prisma.guestTag.findFirst({ where: { id: tagId, venueId }, select: { autoRule: true } });
  if (tag?.autoRule) {
    throw new TagError("Es una etiqueta automática: desactiva su regla en «Etiquetas automáticas»");
  }
  const res = await prisma.guestTag.deleteMany({ where: { id: tagId, venueId } });
  if (res.count === 0) throw new TagError("Etiqueta no encontrada");
}

/** Reemplaza las etiquetas de un cliente (solo ids del mismo local). */
export async function setGuestTags(venueId: string, guestId: string, tagIds: string[]) {
  const guest = await prisma.guest.findFirst({ where: { id: guestId, venueId } });
  if (!guest) throw new TagError("Cliente no encontrado");
  const valid = await prisma.guestTag.findMany({
    where: { venueId, autoRule: null, id: { in: [...new Set(tagIds)] } },
    select: { id: true },
  });
  await prisma.$transaction([
    prisma.guestTagAssignment.deleteMany({ where: { guestId, source: "MANUAL" } }),
    prisma.guestTagAssignment.createMany({
      data: valid.map((t) => ({ guestId, tagId: t.id })),
      skipDuplicates: true,
    }),
  ]);
}

/**
 * Devuelve ids de etiqueta para los nombres dados, creando las que falten
 * (usado por la importación). Coincidencia sin distinguir mayúsculas.
 */
export async function ensureTagsByName(
  venueId: string,
  names: string[],
): Promise<Map<string, string>> {
  const existing = await prisma.guestTag.findMany({ where: { venueId } });
  const map = new Map(existing.map((t) => [t.name.toLowerCase(), t.id]));
  let colorIdx = existing.length;
  for (const raw of names) {
    const name = normalizeTagName(raw);
    if (!name || map.has(name.toLowerCase())) continue;
    const created = await prisma.guestTag.create({
      data: { venueId, name, color: TAG_COLORS[colorIdx++ % TAG_COLORS.length] },
    });
    map.set(name.toLowerCase(), created.id);
  }
  return map;
}
