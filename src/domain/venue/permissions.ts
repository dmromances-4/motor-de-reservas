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

/** Roles que el propietario puede asignar al invitar o editar el equipo. */
export const TEAM_ASSIGNABLE_ROLES = ["OWNER", "MANAGER", "HOST"] as const;
export type TeamRole = (typeof TEAM_ASSIGNABLE_ROLES)[number];

export const TEAM_ROLE_DESCRIPTIONS: Record<TeamRole, string> = {
  OWNER: "Control total, incluido el equipo y los ajustes.",
  MANAGER: "Gestiona reservas, clientes y ajustes del local.",
  HOST: "Opera la sala y las reservas; ve los ajustes sin editarlos.",
};

export function isTeamRole(value: unknown): value is TeamRole {
  return typeof value === "string" && (TEAM_ASSIGNABLE_ROLES as readonly string[]).includes(value);
}

/** Solo el propietario del local (o el superadmin) gestiona el equipo. */
export function canManageTeam(role: VenueRole | null | undefined, isSuperAdmin = false): boolean {
  if (isSuperAdmin) return true;
  return role === "OWNER";
}
