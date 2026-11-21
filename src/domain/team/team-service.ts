import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { appBaseUrl } from "@/lib/google";
import { securityLog } from "@/lib/security-log";
import { sendAccountEmail } from "@/domain/notifications/service";
import { renderInvitationEmail } from "@/domain/auth/emails";
import { passwordPolicyError } from "@/domain/auth/password-policy";
import { BCRYPT_COST } from "@/domain/auth/password-reset";
import { findUserByEmail } from "@/domain/auth/session-user";
import { generateToken, hashToken, normalizeEmail } from "@/domain/auth/tokens";
import type { UserRole } from "@/generated/prisma/client";

/** Roles que se pueden asignar desde el panel (SUPER_ADMIN no). */
export const TEAM_ROLES = ["OWNER", "MANAGER", "HOST"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

export const INVITATION_TTL_DAYS = 7;
const INVITATION_TTL_MS = INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000;

export function isTeamRole(value: unknown): value is TeamRole {
  return typeof value === "string" && (TEAM_ROLES as readonly string[]).includes(value);
}

/** Solo propietarios del local (o superadmin) gestionan el equipo. */
export function canManageTeam(
  user: { isSuperAdmin: boolean; memberships: Array<{ venueId: string; role: UserRole }> },
  venueId: string,
): boolean {
  if (user.isSuperAdmin) return true;
  return user.memberships.some((m) => m.venueId === venueId && m.role === "OWNER");
}

export function buildInvitationUrl(token: string, baseUrl = appBaseUrl()): string {
  return `${baseUrl.replace(/\/$/, "")}/invite/${encodeURIComponent(token)}`;
}

export type TeamMember = {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  joinedAt: Date;
  hasGoogle: boolean;
};

export type PendingInvitation = {
  id: string;
  email: string;
  role: UserRole;
  createdAt: Date;
  expiresAt: Date;
  invitedByName: string | null;
};

export async function listTeam(venueId: string): Promise<{
  members: TeamMember[];
  invitations: PendingInvitation[];
}> {
  const [memberships, invitations] = await Promise.all([
    prisma.membership.findMany({
      where: { venueId },
      orderBy: { createdAt: "asc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            accounts: { where: { provider: "google" }, select: { id: true } },
          },
        },
      },
    }),
    prisma.venueInvitation.findMany({
      where: { venueId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      include: { invitedBy: { select: { name: true } } },
    }),
  ]);
  return {
    members: memberships.map((m) => ({
      membershipId: m.id,
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      joinedAt: m.createdAt,
      hasGoogle: m.user.accounts.length > 0,
    })),
    invitations: invitations.map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      createdAt: i.createdAt,
      expiresAt: i.expiresAt,
      invitedByName: i.invitedBy?.name ?? null,
    })),
  };
}

type Fail<E extends string> = { ok: false; error: E; message: string };

export type InviteResult =
  | { ok: true; invitationId: string; emailSent: boolean }
  | Fail<"INVALID_ROLE" | "ALREADY_MEMBER" | "DINER_ACCOUNT" | "VENUE_NOT_FOUND">;

export async function inviteMember(input: {
  venueId: string;
  email: string;
  role: string;
  invitedById: string;
}): Promise<InviteResult> {
  if (!isTeamRole(input.role)) {
    return { ok: false, error: "INVALID_ROLE", message: "Rol no válido." };
  }
  const email = normalizeEmail(input.email);
  const venue = await prisma.venue.findUnique({
    where: { id: input.venueId },
    select: { id: true, name: true },
  });
  if (!venue) return { ok: false, error: "VENUE_NOT_FOUND", message: "Local no encontrado." };

  const existingUser = await findUserByEmail(email);
  if (existingUser) {
    if (existingUser.accountType === "DINER") {
      return {
        ok: false,
        error: "DINER_ACCOUNT",
        message:
          "Ese email ya se usa en una cuenta de comensal. Invita a un email de trabajo distinto.",
      };
    }
    const member = await prisma.membership.findUnique({
      where: { userId_venueId: { userId: existingUser.id, venueId: venue.id } },
    });
    if (member) {
      return { ok: false, error: "ALREADY_MEMBER", message: "Esa persona ya forma parte del equipo." };
    }
  }

  const token = generateToken();
  const now = new Date();
  const [, invitation] = await prisma.$transaction([
    // Una sola invitación viva por email y local: reenviar revoca la anterior.
    prisma.venueInvitation.updateMany({
      where: { venueId: venue.id, email, acceptedAt: null, revokedAt: null },
      data: { revokedAt: now },
    }),
    prisma.venueInvitation.create({
      data: {
        venueId: venue.id,
        email,
        role: input.role,
        tokenHash: hashToken(token),
        invitedById: input.invitedById,
        expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
      },
    }),
  ]);

  const inviter = await prisma.user.findUnique({
    where: { id: input.invitedById },
    select: { name: true },
  });
  const url = buildInvitationUrl(token);
  const rendered = renderInvitationEmail({
    venueName: venue.name,
    inviterName: inviter?.name ?? null,
    role: input.role,
    url,
    expiresInDays: INVITATION_TTL_DAYS,
  });
  let emailSent = false;
  try {
    ({ sent: emailSent } = await sendAccountEmail({
      kind: "TEAM_INVITATION",
      to: email,
      ...rendered,
      link: url,
    }));
  } catch (error) {
    console.error("[EMAIL TEAM_INVITATION] error enviando", error);
  }
  securityLog("team.invited", {
    userId: input.invitedById,
    email,
    venueId: venue.id,
    detail: input.role,
  });
  return { ok: true, invitationId: invitation.id, emailSent };
}

export async function revokeInvitation(input: {
  venueId: string;
  invitationId: string;
  actorUserId: string;
}): Promise<{ ok: boolean }> {
  const res = await prisma.venueInvitation.updateMany({
    where: { id: input.invitationId, venueId: input.venueId, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (res.count) {
    securityLog("team.invitation_revoked", {
      userId: input.actorUserId,
      venueId: input.venueId,
      detail: input.invitationId,
    });
  }
  return { ok: res.count > 0 };
}

export type MemberChangeResult =
  | { ok: true }
  | Fail<"NOT_FOUND" | "INVALID_ROLE" | "LAST_OWNER">;

async function ownerCount(venueId: string) {
  return prisma.membership.count({ where: { venueId, role: "OWNER" } });
}

export async function changeMemberRole(input: {
  venueId: string;
  membershipId: string;
  role: string;
  actorUserId: string;
}): Promise<MemberChangeResult> {
  if (!isTeamRole(input.role)) {
    return { ok: false, error: "INVALID_ROLE", message: "Rol no válido." };
  }
  const membership = await prisma.membership.findFirst({
    where: { id: input.membershipId, venueId: input.venueId },
  });
  if (!membership) return { ok: false, error: "NOT_FOUND", message: "Miembro no encontrado." };
  if (membership.role === input.role) return { ok: true };
  if (membership.role === "OWNER" && (await ownerCount(input.venueId)) <= 1) {
    return {
      ok: false,
      error: "LAST_OWNER",
      message: "El local necesita al menos un propietario. Nombra a otro antes de cambiar este rol.",
    };
  }
  await prisma.membership.update({ where: { id: membership.id }, data: { role: input.role } });
  securityLog("team.role_changed", {
    userId: input.actorUserId,
    venueId: input.venueId,
    detail: `${membership.userId}:${membership.role}->${input.role}`,
  });
  return { ok: true };
}

export async function removeMember(input: {
  venueId: string;
  membershipId: string;
  actorUserId: string;
}): Promise<MemberChangeResult> {
  const membership = await prisma.membership.findFirst({
    where: { id: input.membershipId, venueId: input.venueId },
  });
  if (!membership) return { ok: false, error: "NOT_FOUND", message: "Miembro no encontrado." };
  if (membership.role === "OWNER" && (await ownerCount(input.venueId)) <= 1) {
    return {
      ok: false,
      error: "LAST_OWNER",
      message: "No puedes quitar al único propietario del local.",
    };
  }
  await prisma.membership.delete({ where: { id: membership.id } });
  securityLog("team.member_removed", {
    userId: input.actorUserId,
    venueId: input.venueId,
    detail: membership.userId,
  });
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Aceptación de invitaciones
// ---------------------------------------------------------------------------

export type InvitationLookup =
  | {
      ok: true;
      invitation: {
        id: string;
        email: string;
        role: UserRole;
        venueId: string;
        venueName: string;
        expiresAt: Date;
      };
    }
  | { ok: false; reason: "NOT_FOUND" | "EXPIRED" | "REVOKED" | "ACCEPTED" };

export async function findInvitationByToken(token: string | undefined): Promise<InvitationLookup> {
  if (!token || token.length < 20 || token.length > 200) return { ok: false, reason: "NOT_FOUND" };
  const inv = await prisma.venueInvitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { venue: { select: { name: true } } },
  });
  if (!inv) return { ok: false, reason: "NOT_FOUND" };
  if (inv.acceptedAt) return { ok: false, reason: "ACCEPTED" };
  if (inv.revokedAt) return { ok: false, reason: "REVOKED" };
  if (inv.expiresAt.getTime() < Date.now()) return { ok: false, reason: "EXPIRED" };
  return {
    ok: true,
    invitation: {
      id: inv.id,
      email: inv.email,
      role: inv.role,
      venueId: inv.venueId,
      venueName: inv.venue.name,
      expiresAt: inv.expiresAt,
    },
  };
}

export const INVITATION_REASON_MESSAGES: Record<
  "NOT_FOUND" | "EXPIRED" | "REVOKED" | "ACCEPTED",
  string
> = {
  NOT_FOUND: "Este enlace de invitación no es válido.",
  EXPIRED: "Esta invitación ha caducado. Pide al propietario del local que te envíe otra.",
  REVOKED: "Esta invitación se ha anulado. Pide al propietario del local que te envíe otra.",
  ACCEPTED: "Esta invitación ya se ha usado. Inicia sesión para entrar al panel.",
};

export type AcceptResult =
  | { ok: true; venueId: string }
  | Fail<"INVALID" | "EMAIL_MISMATCH" | "DINER_ACCOUNT" | "USER_EXISTS" | "WEAK_PASSWORD" | "INVALID_NAME">;

async function consumeInvitation(invitationId: string, userId: string, role: UserRole, venueId: string) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const res = await tx.venueInvitation.updateMany({
      where: { id: invitationId, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
      data: { acceptedAt: now },
    });
    if (res.count !== 1) return false;
    await tx.membership.upsert({
      where: { userId_venueId: { userId, venueId } },
      create: { userId, venueId, role },
      update: {},
    });
    await tx.user.updateMany({
      where: { id: userId, emailVerified: null },
      data: { emailVerified: now },
    });
    return true;
  });
}

/** Acepta la invitación para un usuario ya existente (con sesión o vía Google). */
export async function acceptInvitationForUser(input: {
  token: string;
  userId: string;
}): Promise<AcceptResult> {
  const lookup = await findInvitationByToken(input.token);
  if (!lookup.ok) {
    return { ok: false, error: "INVALID", message: INVITATION_REASON_MESSAGES[lookup.reason] };
  }
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, email: true, accountType: true },
  });
  if (!user) return { ok: false, error: "INVALID", message: "Usuario no encontrado." };
  if (normalizeEmail(user.email) !== lookup.invitation.email) {
    return {
      ok: false,
      error: "EMAIL_MISMATCH",
      message: `La invitación es para ${lookup.invitation.email}. Entra con esa cuenta para aceptarla.`,
    };
  }
  if (user.accountType === "DINER") {
    return {
      ok: false,
      error: "DINER_ACCOUNT",
      message: "Ese email pertenece a una cuenta de comensal y no puede unirse a un equipo.",
    };
  }
  const ok = await consumeInvitation(
    lookup.invitation.id,
    user.id,
    lookup.invitation.role,
    lookup.invitation.venueId,
  );
  if (!ok) return { ok: false, error: "INVALID", message: INVITATION_REASON_MESSAGES.ACCEPTED };
  securityLog("team.invitation_accepted", {
    userId: user.id,
    venueId: lookup.invitation.venueId,
  });
  return { ok: true, venueId: lookup.invitation.venueId };
}

/** Acepta la invitación creando una cuenta nueva con contraseña. */
export async function acceptInvitationWithPassword(input: {
  token: string;
  name: string;
  password: string;
}): Promise<AcceptResult & { email?: string }> {
  const lookup = await findInvitationByToken(input.token);
  if (!lookup.ok) {
    return { ok: false, error: "INVALID", message: INVITATION_REASON_MESSAGES[lookup.reason] };
  }
  const name = input.name.trim();
  if (name.length < 2 || name.length > 100) {
    return { ok: false, error: "INVALID_NAME", message: "Escribe tu nombre (mínimo 2 caracteres)." };
  }
  const policyError = passwordPolicyError(input.password);
  if (policyError) return { ok: false, error: "WEAK_PASSWORD", message: policyError };

  if (await findUserByEmail(lookup.invitation.email)) {
    return {
      ok: false,
      error: "USER_EXISTS",
      message: "Ya existe una cuenta con este email. Inicia sesión para aceptar la invitación.",
    };
  }
  const user = await prisma.user.create({
    data: {
      email: lookup.invitation.email,
      name,
      passwordHash: await bcrypt.hash(input.password, BCRYPT_COST),
      accountType: "STAFF",
      // El enlace llegó a este email: queda verificado.
      emailVerified: new Date(),
    },
  });
  const ok = await consumeInvitation(
    lookup.invitation.id,
    user.id,
    lookup.invitation.role,
    lookup.invitation.venueId,
  );
  if (!ok) {
    await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
    return { ok: false, error: "INVALID", message: INVITATION_REASON_MESSAGES.ACCEPTED };
  }
  securityLog("team.invitation_accepted", {
    userId: user.id,
    venueId: lookup.invitation.venueId,
    detail: "new_account",
  });
  return { ok: true, venueId: lookup.invitation.venueId, email: user.email };
}
