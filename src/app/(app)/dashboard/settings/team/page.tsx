import { auth } from "@/lib/auth";
import { getSettingsContext } from "@/lib/settings-context";
import { canManageTeam, type VenueRole } from "@/domain/venue/permissions";
import { listTeam } from "@/domain/team/team-service";
import { isEmailVerified } from "@/domain/auth/email-verification";
import { TeamPanel } from "@/components/settings/team-panel";

/**
 * Equipo del local: miembros, invitaciones y roles (<TeamPanel />, de
 * feat/v2-auth). El propietario gestiona; encargado y sala lo ven en lectura.
 */
export default async function TeamSettingsPage() {
  const [ctx, session] = await Promise.all([getSettingsContext(), auth()]);
  if (!ctx || !session?.user) return null;
  const [{ members, invitations }, emailVerified] = await Promise.all([
    listTeam(ctx.venue.id),
    isEmailVerified(session.user.id),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display text-base font-semibold text-[var(--ink)]">Equipo</h3>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Quién tiene acceso al panel de {ctx.venue.name}. Propietario y encargado editan los ajustes; sala solo los
          consulta. Solo el propietario invita y cambia roles.
        </p>
      </div>
      <TeamPanel
        venueId={ctx.venue.id}
        venueName={ctx.venue.name}
        canManage={canManageTeam(ctx.access.role, session.user.isSuperAdmin)}
        currentUserId={session.user.id}
        emailVerified={emailVerified}
        members={members.map((m) => ({
          ...m,
          role: m.role as VenueRole,
          joinedAt: m.joinedAt.toISOString(),
        }))}
        invitations={invitations.map((i) => ({
          ...i,
          role: i.role as VenueRole,
          createdAt: i.createdAt.toISOString(),
          expiresAt: i.expiresAt.toISOString(),
        }))}
      />
    </div>
  );
}
