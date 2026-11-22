import { BRAND_NAME } from "@/lib/brand";
import { escapeHtml } from "@/domain/communications/render";
import { ROLE_LABELS, type TeamRole } from "@/domain/venue/permissions";

/**
 * Emails de cuenta (recuperar contraseña, invitación de equipo). Mismo
 * esqueleto visual que los emails al cliente de src/domain/communications/render.ts
 * (cabecera de color, cuerpo, pie gris) para que la marca sea coherente.
 */

export type AuthEmail = { subject: string; html: string; text: string };

const BRAND = BRAND_NAME;
const ACCENT = "#1a1a2e";

function layout(params: {
  subject: string;
  header: string;
  paragraphs: string[];
  button: { label: string; url: string };
  footnote: string;
}): string {
  const paragraphs = params.paragraphs
    .map((p) => `<p style="margin:0 0 16px;line-height:1.5">${p}</p>`)
    .join("");
  const url = escapeHtml(params.button.url);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${escapeHtml(params.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5">
<div style="padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#18181b;font-size:15px">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e4e4e7">
<div style="background:${ACCENT};color:#ffffff;padding:16px 24px;font-size:18px;font-weight:bold">${escapeHtml(params.header)}</div>
<div style="padding:24px">${paragraphs}
<p style="margin:0 0 16px;line-height:1.5"><a href="${url}" style="display:inline-block;margin:4px 0;padding:10px 18px;border-radius:6px;background:${ACCENT};color:#ffffff;text-decoration:none;font-weight:bold">${escapeHtml(params.button.label)}</a></p>
<p style="margin:0 0 16px;line-height:1.5;font-size:13px;color:#52525b">Si el botón no funciona, copia este enlace en tu navegador:<br/><a href="${url}" style="color:${ACCENT};word-break:break-all">${url}</a></p>
</div>
<div style="padding:16px 24px;font-size:12px;color:#71717a;border-top:1px solid #e4e4e7">${escapeHtml(params.footnote)}</div>
</div>
</div>
</body></html>`;
}

export function renderPasswordResetEmail(params: {
  name: string;
  url: string;
  expiresInMinutes: number;
}): AuthEmail {
  const subject = "Restablece tu contraseña";
  const html = layout({
    subject,
    header: BRAND,
    paragraphs: [
      `Hola ${escapeHtml(params.name)},`,
      "Hemos recibido una solicitud para restablecer la contraseña de tu cuenta. Pulsa el botón para elegir una nueva.",
      `El enlace caduca en ${params.expiresInMinutes} minutos y solo se puede usar una vez.`,
    ],
    button: { label: "Elegir nueva contraseña", url: params.url },
    footnote:
      "Si no has pedido este cambio, ignora este email: tu contraseña actual sigue siendo válida.",
  });
  const text = [
    `Hola ${params.name},`,
    "",
    "Hemos recibido una solicitud para restablecer la contraseña de tu cuenta.",
    `Elige una nueva aquí (caduca en ${params.expiresInMinutes} minutos y es de un solo uso):`,
    params.url,
    "",
    "Si no has pedido este cambio, ignora este email.",
  ].join("\n");
  return { subject, html, text };
}

export function renderInvitationEmail(params: {
  venueName: string;
  inviterName: string | null;
  role: TeamRole;
  url: string;
  expiresInDays: number;
}): AuthEmail {
  const subject = `Te han invitado al equipo de ${params.venueName}`;
  const who = params.inviterName
    ? `<strong>${escapeHtml(params.inviterName)}</strong> te ha invitado`
    : "Te han invitado";
  const html = layout({
    subject,
    header: params.venueName,
    paragraphs: [
      "Hola,",
      `${who} a unirte al equipo de <strong>${escapeHtml(params.venueName)}</strong> en ${BRAND} con el rol <strong>${escapeHtml(ROLE_LABELS[params.role])}</strong>.`,
      `Acepta la invitación para crear tu acceso (con contraseña o con Google) o vincularla a tu cuenta actual. Caduca en ${params.expiresInDays} días.`,
    ],
    button: { label: "Aceptar invitación", url: params.url },
    footnote: "Si no esperabas esta invitación, puedes ignorar este email.",
  });
  const text = [
    "Hola,",
    "",
    `${params.inviterName ?? "Alguien"} te ha invitado a unirte al equipo de ${params.venueName} (${BRAND}) con el rol ${ROLE_LABELS[params.role]}.`,
    `Acepta la invitación aquí (caduca en ${params.expiresInDays} días):`,
    params.url,
    "",
    "Si no esperabas esta invitación, ignora este email.",
  ].join("\n");
  return { subject, html, text };
}

export function renderEmailVerificationEmail(params: {
  name: string;
  url: string;
  expiresInHours: number;
}): AuthEmail {
  const subject = "Confirma tu email";
  const html = layout({
    subject,
    header: BRAND,
    paragraphs: [
      `Hola ${escapeHtml(params.name)},`,
      `Gracias por crear tu cuenta en ${BRAND}. Pulsa el botón para confirmar que este email es tuyo.`,
      `El enlace caduca en ${params.expiresInHours} horas y solo se puede usar una vez.`,
    ],
    button: { label: "Confirmar mi email", url: params.url },
    footnote: "Si no has creado ninguna cuenta, ignora este email: nadie podrá usarla sin confirmarlo.",
  });
  const text = [
    `Hola ${params.name},`,
    "",
    `Gracias por crear tu cuenta en ${BRAND}.`,
    `Confirma tu email aquí (caduca en ${params.expiresInHours} horas y es de un solo uso):`,
    params.url,
    "",
    "Si no has creado ninguna cuenta, ignora este email.",
  ].join("\n");
  return { subject, html, text };
}
