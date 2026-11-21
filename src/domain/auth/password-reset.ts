import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { appBaseUrl } from "@/lib/google";
import { rateLimit } from "@/lib/rate-limit";
import { securityLog } from "@/lib/security-log";
import { sendAccountEmail } from "@/domain/notifications/service";
import { renderPasswordResetEmail } from "./emails";
import { passwordPolicyError } from "./password-policy";
import { findUserByEmail } from "./session-user";
import { generateToken, hashToken, normalizeEmail } from "./tokens";

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hora
export const BCRYPT_COST = 10;

const IP_LIMIT = { limit: 5, windowMs: 15 * 60 * 1000 };
const EMAIL_LIMIT = { limit: 3, windowMs: 60 * 60 * 1000 };
const RESET_SUBMIT_LIMIT = { limit: 10, windowMs: 15 * 60 * 1000 };

export type ResetZone = "staff" | "diner";

export function buildResetUrl(token: string, baseUrl = appBaseUrl()): string {
  return `${baseUrl.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
}

/**
 * Pide un enlace de recuperación. Respuesta neutra: nunca revela si el email
 * existe. Solo informa del límite por IP (que no depende del email).
 */
export async function requestPasswordReset(input: {
  email: string;
  ip: string;
}): Promise<{ status: "ok" | "rate_limited" }> {
  const email = normalizeEmail(input.email);

  if (!rateLimit(`pwreset:ip:${input.ip}`, IP_LIMIT.limit, IP_LIMIT.windowMs).success) {
    securityLog("password.reset_rate_limited", { email, ip: input.ip, detail: "ip" });
    return { status: "rate_limited" };
  }
  // Límite por email silencioso: no se envía, pero se responde igual.
  if (!rateLimit(`pwreset:email:${email}`, EMAIL_LIMIT.limit, EMAIL_LIMIT.windowMs).success) {
    securityLog("password.reset_rate_limited", { email, ip: input.ip, detail: "email" });
    return { status: "ok" };
  }

  const user = await findUserByEmail(email);
  securityLog("password.reset_requested", {
    userId: user?.id,
    email,
    ip: input.ip,
    detail: user ? undefined : "unknown_email",
  });
  if (!user) return { status: "ok" };

  const token = generateToken();
  const now = new Date();
  await prisma.$transaction([
    // Invalida cualquier enlace anterior aún sin usar.
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
        requestedIp: input.ip.slice(0, 64),
      },
    }),
  ]);

  const url = buildResetUrl(token);
  const email_ = renderPasswordResetEmail({
    name: user.name,
    url,
    expiresInMinutes: RESET_TOKEN_TTL_MS / 60_000,
  });
  try {
    await sendAccountEmail({ kind: "PASSWORD_RESET", to: user.email, ...email_, link: url });
  } catch (error) {
    console.error("[EMAIL PASSWORD_RESET] error enviando", error);
  }
  return { status: "ok" };
}

export type ResetTokenState =
  | { valid: true; userId: string; accountType: "STAFF" | "DINER" }
  | { valid: false };

export async function inspectResetToken(token: string | undefined): Promise<ResetTokenState> {
  if (!token || token.length < 20 || token.length > 200) return { valid: false };
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, accountType: true } } },
  });
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    return { valid: false };
  }
  return { valid: true, userId: record.user.id, accountType: record.user.accountType };
}

export type ResetResult =
  | { ok: true; accountType: "STAFF" | "DINER" }
  | { ok: false; error: "INVALID_TOKEN" | "WEAK_PASSWORD" | "RATE_LIMITED"; message?: string };

export async function resetPasswordWithToken(input: {
  token: string;
  password: string;
  ip: string;
}): Promise<ResetResult> {
  if (
    !rateLimit(`pwreset:submit:${input.ip}`, RESET_SUBMIT_LIMIT.limit, RESET_SUBMIT_LIMIT.windowMs)
      .success
  ) {
    return { ok: false, error: "RATE_LIMITED" };
  }
  const policyError = passwordPolicyError(input.password);
  if (policyError) return { ok: false, error: "WEAK_PASSWORD", message: policyError };

  const state = await inspectResetToken(input.token);
  if (!state.valid) {
    securityLog("password.reset_invalid_token", { ip: input.ip });
    return { ok: false, error: "INVALID_TOKEN" };
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  const now = new Date();
  // Marca el token como usado de forma atómica: si otra petición lo consumió
  // antes (doble clic, carrera), updateMany devuelve 0 y no cambiamos nada.
  const consumed = await prisma.$transaction(async (tx) => {
    const res = await tx.passwordResetToken.updateMany({
      where: { tokenHash: hashToken(input.token), usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (res.count !== 1) return false;
    await tx.user.update({
      where: { id: state.userId },
      data: { passwordHash, passwordChangedAt: now, emailVerified: now },
    });
    await tx.passwordResetToken.updateMany({
      where: { userId: state.userId, usedAt: null },
      data: { usedAt: now },
    });
    return true;
  });
  if (!consumed) return { ok: false, error: "INVALID_TOKEN" };

  securityLog("password.reset_completed", { userId: state.userId, ip: input.ip });
  return { ok: true, accountType: state.accountType };
}
