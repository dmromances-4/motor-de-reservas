/**
 * Permisos de los ajustes del local. HOST (sala) ve los ajustes en solo
 * lectura; MANAGER y OWNER los editan. El superadmin de la plataforma puede
 * editar cualquier local.
 */
export type VenueRole = "SUPER_ADMIN" | "OWNER" | "MANAGER" | "HOST";

export const SETTINGS_EDITOR_ROLES: readonly VenueRole[] = ["SUPER_ADMIN", "OWNER", "MANAGER"];

export const ROLE_LABELS: Record<VenueRole, string> = {
  SUPER_ADMIN: "Superadmin",
  OWNER: "Propietario",
  MANAGER: "Encargado",
  HOST: "Sala (solo lectura)",
};

export function canEditSettings(role: VenueRole | null | undefined, isSuperAdmin = false): boolean {
  if (isSuperAdmin) return true;
  return role ? SETTINGS_EDITOR_ROLES.includes(role) : false;
}
