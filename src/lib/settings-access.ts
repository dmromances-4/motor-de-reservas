import { requireVenueAccess } from "@/lib/auth";
import { canEditSettings, type VenueRole } from "@/domain/venue/permissions";

export type SettingsAccess = { role: VenueRole | null; canEdit: boolean };

/** Rol del usuario en el local y si puede editar los ajustes. */
export async function getSettingsAccess(venueId: string): Promise<SettingsAccess> {
  const { session, membership } = await requireVenueAccess(venueId);
  const role = (membership?.role ?? (session.user.isSuperAdmin ? "SUPER_ADMIN" : null)) as
    | VenueRole
    | null;
  return { role, canEdit: canEditSettings(role, session.user.isSuperAdmin) };
}

/** Para server actions de ajustes: lanza FORBIDDEN si el rol solo puede leer. */
export async function requireSettingsEditor(venueId: string) {
  const access = await getSettingsAccess(venueId);
  if (!access.canEdit) throw new Error("FORBIDDEN");
  return access;
}
