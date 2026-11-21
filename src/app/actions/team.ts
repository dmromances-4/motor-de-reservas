"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth, signIn, unstable_update } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { canManageTeam, type VenueRole } from "@/domain/venue/permissions";
import {
  acceptInvitationForUser,
  acceptInvitationWithPassword,
  changeMemberRole,
  inviteMember,
  removeMember,
  revokeInvitation,
} from "@/domain/team/team-service";

export type TeamActionState = { ok: boolean; message?: string } | null;

const TEAM_PATHS = ["/dashboard/settings", "/dashboard/settings/team"];

function revalidateTeam() {
  for (const p of TEAM_PATHS) revalidatePath(p);
}

/**
 * Comprueba contra la base (no contra el JWT, que puede tener hasta 1 min de
 * antigüedad) que el usuario es propietario del local o superadmin.
 */
async function requireTeamManager(venueId: string) {
  const session = await auth();
  if (!session?.user) return null;
  if (session.user.isSuperAdmin) return session;
  const membership = await prisma.membership.findUnique({
    where: { userId_venueId: { userId: session.user.id, venueId } },
    select: { role: true },
  });
  return canManageTeam(membership?.role as VenueRole | undefined) ? session : null;
}

const FORBIDDEN: TeamActionState = {
  ok: false,
  message: "Solo el propietario del local puede gestionar el equipo.",
};

export async function inviteMemberAction(
  _prev: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  const venueId = String(formData.get("venueId") ?? "");
  const session = await requireTeamManager(venueId);
  if (!session) return FORBIDDEN;

  const email = String(formData.get("email") ?? "").trim();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Escribe un email válido." };
  }
  if (!rateLimit(`team:invite:${session.user.id}`, 20, 60 * 60 * 1000).success) {
    return { ok: false, message: "Has enviado muchas invitaciones seguidas. Espera un rato." };
  }
  const result = await inviteMember({
    venueId,
    email,
    role: String(formData.get("role") ?? ""),
    invitedById: session.user.id,
  });
  if (!result.ok) return { ok: false, message: result.message };
  revalidateTeam();
  return {
    ok: true,
    message: result.emailSent
      ? `Invitación enviada a ${email}.`
      : `Invitación creada para ${email}. El email no se ha podido enviar (revisa la configuración de correo); el enlace aparece en el log del servidor en desarrollo.`,
  };
}

export async function revokeInvitationAction(
  venueId: string,
  invitationId: string,
): Promise<TeamActionState> {
  const session = await requireTeamManager(venueId);
  if (!session) return FORBIDDEN;
  const result = await revokeInvitation({ venueId, invitationId, actorUserId: session.user.id });
  revalidateTeam();
  return result.ok
    ? { ok: true, message: "Invitación anulada." }
    : { ok: false, message: "La invitación ya no estaba pendiente." };
}

export async function changeMemberRoleAction(
  venueId: string,
  membershipId: string,
  role: string,
): Promise<TeamActionState> {
  const session = await requireTeamManager(venueId);
  if (!session) return FORBIDDEN;
  const result = await changeMemberRole({
    venueId,
    membershipId,
    role,
    actorUserId: session.user.id,
  });
  if (!result.ok) return { ok: false, message: result.message };
  await unstable_update({});
  revalidateTeam();
  return { ok: true, message: "Rol actualizado." };
}

export async function removeMemberAction(
  venueId: string,
  membershipId: string,
): Promise<TeamActionState> {
  const session = await requireTeamManager(venueId);
  if (!session) return FORBIDDEN;
  const result = await removeMember({ venueId, membershipId, actorUserId: session.user.id });
  if (!result.ok) return { ok: false, message: result.message };
  await unstable_update({});
  revalidateTeam();
  return { ok: true, message: "Acceso retirado." };
}

// ---------------------------------------------------------------------------
// Aceptar invitación (/invite/[token])
// ---------------------------------------------------------------------------

async function activateVenue(venueId: string) {
  const cookieStore = await cookies();
  cookieStore.set("activeVenueId", venueId, { path: "/" });
}

/** Usuario con sesión abierta acepta la invitación. */
export async function acceptInvitationAction(
  _prev: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  const session = await auth();
  if (!session?.user) return { ok: false, message: "Inicia sesión para aceptar la invitación." };
  const token = String(formData.get("token") ?? "");
  const result = await acceptInvitationForUser({ token, userId: session.user.id });
  if (!result.ok) return { ok: false, message: result.message };
  await unstable_update({});
  await activateVenue(result.venueId);
  redirect("/dashboard");
}

/** Usuario nuevo: crea su cuenta con contraseña y entra. */
export async function acceptInvitationWithPasswordAction(
  _prev: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  const password = String(formData.get("password") ?? "");
  if (password !== String(formData.get("confirm") ?? "")) {
    return { ok: false, message: "Las contraseñas no coinciden." };
  }
  const result = await acceptInvitationWithPassword({
    token: String(formData.get("token") ?? ""),
    name: String(formData.get("name") ?? ""),
    password,
  });
  if (!result.ok || !result.email) {
    return { ok: false, message: result.ok ? "No se pudo crear la cuenta." : result.message };
  }
  await activateVenue(result.venueId);
  await signIn("credentials", { email: result.email, password, redirectTo: "/dashboard" });
  return { ok: true };
}
