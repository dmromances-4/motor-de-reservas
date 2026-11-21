import { SETTINGS_EDITOR_ROLES, type VenueRole } from "@/domain/venue/permissions";

/**
 * Permisos del CRM.
 *
 * - Todo el equipo (incluido HOST) consulta fichas, busca clientes y añade notas.
 * - Editar fichas, preferencias y etiquetas, fusionar duplicados, anonimizar,
 *   exportar (CSV o RGPD), importar y las acciones masivas: solo MANAGER/OWNER
 *   (y el superadmin de la plataforma).
 */
export type CrmAction = "view" | "note" | "manage";

export function canManageGuests(role: VenueRole | null | undefined, isSuperAdmin = false): boolean {
  if (isSuperAdmin) return true;
  return role ? SETTINGS_EDITOR_ROLES.includes(role) : false;
}

export function canDoCrm(
  action: CrmAction,
  role: VenueRole | null | undefined,
  isSuperAdmin = false,
): boolean {
  if (action === "manage") return canManageGuests(role, isSuperAdmin);
  return isSuperAdmin || !!role;
}

export const CRM_FORBIDDEN_MESSAGE =
  "Tu rol solo permite consultar fichas y añadir notas. Pide a un encargado que lo haga.";
