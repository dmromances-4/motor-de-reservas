import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { getCrmAccess } from "@/lib/crm-access";
import { NoVenue } from "@/components/dashboard/no-venue";
import { AutoTagsConfig, type AutoTagView } from "@/components/dashboard/guests/auto-tags-config";
import { ensureAutoTags } from "@/domain/crm/crm-sync-service";

export default async function AutoTagsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const venueId = await getActiveVenueId();
  if (!venueId) return <NoVenue />;
  const access = await getCrmAccess(venueId);

  const defs = await ensureAutoTags(venueId);
  const views: AutoTagView[] = await Promise.all(
    defs.map(async (d) => {
      const [count, examples] = await Promise.all([
        prisma.guestTagAssignment.count({ where: { tagId: d.id } }),
        prisma.guestTagAssignment.findMany({
          where: { tagId: d.id, source: "AUTO" },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: { reason: true, guest: { select: { id: true, firstName: true, lastName: true } } },
        }),
      ]);
      return {
        rule: d.rule,
        name: d.name,
        color: d.color,
        count,
        config: d.config,
        examples: examples.map((e) => ({
          id: e.guest.id,
          name: `${e.guest.firstName} ${e.guest.lastName ?? ""}`.trim(),
          reason: e.reason,
        })),
      };
    }),
  );

  return (
    <div className="space-y-6">
      <Link href="/dashboard/guests" className="text-sm text-[var(--muted)] hover:underline">
        ← Clientes
      </Link>
      <div>
        <h2 className="font-display text-2xl font-bold text-[var(--ink)]">Etiquetas automáticas</h2>
        <p className="max-w-2xl text-[var(--muted)]">
          Se calculan solas con el historial de reservas y el gasto del TPV, y cada cliente muestra por qué la tiene. Se
          recalculan al abrir una ficha, varias veces al día y al guardar una regla.
          {!access.canManage && " Solo un encargado puede cambiar las reglas."}
        </p>
      </div>
      <AutoTagsConfig tags={views} canManage={access.canManage} />
    </div>
  );
}
