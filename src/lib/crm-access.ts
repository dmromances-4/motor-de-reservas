import { requireVenueAccess } from "@/lib/auth";
import { getActiveVenueId } from "@/lib/venue-context";
import type { VenueRole } from "@/domain/venue/permissions";
import { canManageGuests } from "@/domain/crm/permissions";

export type CrmAccess = {
  venueId: string;
  role: VenueRole | null;
  canManage: boolean;
  userId: string;
  userName: string | null;
};

export class CrmForbiddenError extends Error {}

/** Acceso al CRM del local activo (cookie validada contra las membresías). */
export async function getCrmAccess(venueId?: string): Promise<CrmAccess> {
  const id = venueId ?? (await getActiveVenueId());
  if (!id) throw new Error("NO_VENUE");
  const { session, membership } = await requireVenueAccess(id);
  const role = (membership?.role ?? (session.user.isSuperAdmin ? "SUPER_ADMIN" : null)) as
    | VenueRole
    | null;
  return {
    venueId: id,
    role,
    canManage: canManageGuests(role, session.user.isSuperAdmin),
    userId: session.user.id,
    userName: session.user.name ?? session.user.email ?? null,
  };
}

/** Lanza CrmForbiddenError si el rol no puede gestionar clientes (HOST). */
export async function requireCrmManager(venueId?: string): Promise<CrmAccess> {
  const access = await getCrmAccess(venueId);
  if (!access.canManage) throw new CrmForbiddenError("FORBIDDEN");
  return access;
}
