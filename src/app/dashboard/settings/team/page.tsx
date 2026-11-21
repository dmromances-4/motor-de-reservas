import { prisma } from "@/lib/prisma";
import { getSettingsContext } from "@/lib/settings-context";
import { ROLE_LABELS, type VenueRole } from "@/domain/venue/permissions";

/**
 * Equipo del local. La gestión (invitar, cambiar rol, quitar acceso) llega con
 * la rama feat/v2-auth en `src/components/settings/team-panel.tsx`: al
 * fusionarla, montar <TeamPanel /> en el hueco marcado abajo.
 */
export default async function TeamSettingsPage() {
  const ctx = await getSettingsContext();
  if (!ctx) return null;
  const members = await prisma.membership.findMany({
    where: { venueId: ctx.venue.id },
    include: { user: { select: { name: true, email: true } } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6">
        <h3 className="font-display text-base font-semibold text-[var(--ink)]">Equipo</h3>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Quién tiene acceso al panel de {ctx.venue.name}. Propietario y encargado editan los ajustes; sala solo los consulta.
        </p>
        <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--line)]">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="bg-[var(--bg-2)] text-left text-xs text-[var(--muted)]">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">Persona</th>
                <th scope="col" className="px-4 py-2 font-medium">Rol</th>
                <th scope="col" className="px-4 py-2 font-medium">Desde</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-t border-[var(--line)]">
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-[var(--ink)]">{m.user.name}</p>
                    <p className="text-xs text-[var(--muted)]">{m.user.email}</p>
                  </td>
                  <td className="px-4 py-2.5">{ROLE_LABELS[m.role as VenueRole]}</td>
                  <td className="px-4 py-2.5 text-[var(--muted)]">{m.createdAt.toLocaleDateString("es-ES")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* HUECO feat/v2-auth: aquí va <TeamPanel venueId={ctx.venue.id} canEdit={ctx.access.canEdit} /> (invitaciones y roles). */}
      <section
        aria-label="Gestión del equipo"
        className="rounded-2xl border border-dashed border-[var(--line-strong)] bg-[var(--bg-2)] p-5 text-sm text-[var(--muted)] sm:p-6"
      >
        <p className="font-medium text-[var(--ink)]">Invitaciones y cambios de rol</p>
        <p className="mt-1">
          Pronto podrás invitar a tu equipo por email y cambiar sus roles desde aquí. Mientras tanto, escríbenos para dar de alta a alguien.
        </p>
      </section>
    </div>
  );
}
