/**
 * Log mínimo de eventos de seguridad (login, recuperación de contraseña,
 * invitaciones…). Una línea JSON por evento con prefijo [security] para poder
 * filtrar con `docker logs ... | grep '\[security\]'`. Nunca incluye
 * contraseñas ni tokens; el email va enmascarado.
 */

export type SecurityEvent =
  | "login.success"
  | "login.failed"
  | "login.rate_limited"
  | "google.login"
  | "google.linked"
  | "google.unlinked"
  | "google.rejected"
  | "google.password_revoked"
  | "password.reset_requested"
  | "password.reset_rate_limited"
  | "password.reset_completed"
  | "password.reset_invalid_token"
  | "password.changed"
  | "password.change_failed"
  | "email.verification_sent"
  | "email.verification_rate_limited"
  | "email.verified"
  | "email.verification_invalid_token"
  | "team.invited"
  | "team.invitation_revoked"
  | "team.invitation_accepted"
  | "team.role_changed"
  | "team.member_removed";

export function maskEmail(email: string | null | undefined): string | undefined {
  if (!email) return undefined;
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 1)}***@${domain}`;
}

export function securityLog(
  event: SecurityEvent,
  data: {
    userId?: string | null;
    email?: string | null;
    ip?: string | null;
    venueId?: string | null;
    detail?: string;
  } = {},
) {
  const entry = {
    at: new Date().toISOString(),
    event,
    userId: data.userId ?? undefined,
    email: maskEmail(data.email),
    ip: data.ip ?? undefined,
    venueId: data.venueId ?? undefined,
    detail: data.detail,
  };
  if (process.env.NODE_ENV === "test") return;
  console.info(`[security] ${JSON.stringify(entry)}`);
}

/** IP del cliente detrás de Cloudflare Tunnel / proxy. */
export function clientIpFromHeaders(headers: Headers | null | undefined): string {
  if (!headers) return "unknown";
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headers.get("x-real-ip") ??
    "unknown"
  );
}
