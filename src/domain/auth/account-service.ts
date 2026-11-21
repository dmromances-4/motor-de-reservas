import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { securityLog } from "@/lib/security-log";
import { passwordPolicyError } from "./password-policy";
import { BCRYPT_COST } from "./password-reset";

export type AccountSecurity = {
  email: string;
  hasPassword: boolean;
  google: { email: string | null; linkedAt: Date } | null;
};

export async function getAccountSecurity(userId: string): Promise<AccountSecurity | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      passwordHash: true,
      accounts: { where: { provider: "google" }, select: { email: true, createdAt: true } },
    },
  });
  if (!user) return null;
  const google = user.accounts[0];
  return {
    email: user.email,
    hasPassword: Boolean(user.passwordHash),
    google: google ? { email: google.email, linkedAt: google.createdAt } : null,
  };
}

export type ChangePasswordResult =
  | { ok: true }
  | {
      ok: false;
      error: "WRONG_PASSWORD" | "WEAK_PASSWORD" | "SAME_PASSWORD" | "RATE_LIMITED" | "NOT_FOUND";
      message: string;
    };

/**
 * Cambia (o crea, si la cuenta es solo de Google) la contraseña. Exige la
 * actual cuando existe. Marca passwordChangedAt para cerrar otras sesiones.
 */
export async function changePassword(input: {
  userId: string;
  currentPassword?: string;
  newPassword: string;
  ip: string;
}): Promise<ChangePasswordResult> {
  if (!rateLimit(`pwchange:${input.userId}`, 5, 15 * 60 * 1000).success) {
    return {
      ok: false,
      error: "RATE_LIMITED",
      message: "Demasiados intentos. Espera unos minutos y vuelve a probar.",
    };
  }
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, email: true, passwordHash: true },
  });
  if (!user) return { ok: false, error: "NOT_FOUND", message: "Usuario no encontrado." };

  if (user.passwordHash) {
    const valid = await bcrypt.compare(input.currentPassword ?? "", user.passwordHash);
    if (!valid) {
      securityLog("password.change_failed", { userId: user.id, ip: input.ip });
      return {
        ok: false,
        error: "WRONG_PASSWORD",
        message: "La contraseña actual no es correcta.",
      };
    }
    if (input.currentPassword === input.newPassword) {
      return {
        ok: false,
        error: "SAME_PASSWORD",
        message: "La nueva contraseña debe ser distinta de la actual.",
      };
    }
  }

  const policyError = passwordPolicyError(input.newPassword);
  if (policyError) return { ok: false, error: "WEAK_PASSWORD", message: policyError };

  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await bcrypt.hash(input.newPassword, BCRYPT_COST),
        passwordChangedAt: now,
      },
    }),
    // Un cambio de contraseña invalida cualquier enlace de recuperación pendiente.
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    }),
  ]);
  securityLog("password.changed", { userId: user.id, ip: input.ip });
  return { ok: true };
}

export type UnlinkGoogleResult =
  | { ok: true }
  | { ok: false; error: "NO_PASSWORD" | "NOT_LINKED"; message: string };

/** Desvincula Google. Solo si hay contraseña: si no, el usuario se quedaría sin acceso. */
export async function unlinkGoogle(userId: string): Promise<UnlinkGoogleResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, accounts: { where: { provider: "google" } } },
  });
  if (!user || user.accounts.length === 0) {
    return { ok: false, error: "NOT_LINKED", message: "No tienes Google vinculado." };
  }
  if (!user.passwordHash) {
    return {
      ok: false,
      error: "NO_PASSWORD",
      message: "Crea una contraseña antes de desvincular Google, o te quedarías sin acceso.",
    };
  }
  await prisma.account.deleteMany({ where: { userId, provider: "google" } });
  securityLog("google.unlinked", { userId });
  return { ok: true };
}
