import { renderCampaignTemplate } from "@/domain/marketing/template";
import { formatDate, formatTime } from "@/lib/utils";
import { EMAIL_TEMPLATE_DEFAULTS, type TemplateType } from "./catalog";

/**
 * Render puro de los emails al cliente (sin Prisma ni Node APIs) para que el
 * panel pueda pintar la vista previa en el navegador con el mismo código que
 * se usa al enviar.
 *
 * Formato del cuerpo: texto plano con un subconjunto mínimo de marcado:
 *   - línea en blanco = párrafo, salto de línea = <br>
 *   - **negrita**
 *   - [texto](https://url) = enlace con estilo de botón
 *   - URLs sueltas se convierten en enlaces
 */

export type TemplateOverride = {
  subject?: string | null;
  body?: string | null;
  imageUrl?: string | null;
};

export type EmailVenue = {
  name: string;
  primaryColor?: string | null;
  address?: string | null;
  phone?: string | null;
};

export type RenderedEmail = { subject: string; html: string; text: string };

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildTemplateVars(input: {
  firstName: string;
  lastName?: string | null;
  dateTime: Date | string;
  partySize: number;
  serviceName?: string | null;
  confirmationCode: string;
  venue: EmailVenue;
  timezone: string;
  links: { manage: string; cancel: string; reconfirm: string };
}): Record<string, string> {
  return {
    nombre: input.firstName,
    apellidos: input.lastName ?? "",
    fecha: formatDate(input.dateTime, input.timezone),
    hora: formatTime(input.dateTime, input.timezone),
    personas: String(input.partySize),
    servicio: input.serviceName ?? "",
    codigo: input.confirmationCode,
    local: input.venue.name,
    direccion_local: input.venue.address ?? "",
    telefono_local: input.venue.phone ?? "",
    enlace_gestionar: input.links.manage,
    enlace_cancelar: input.links.cancel,
    enlace_reconfirmar: input.links.reconfirm,
  };
}

function isSafeColor(color: string | null | undefined): color is string {
  return Boolean(color && /^#[0-9a-fA-F]{3,8}$/.test(color));
}

const LINK_OR_URL = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+)/g;

function bodyToHtml(escapedBody: string, accent: string): string {
  const withLinks = escapedBody.replace(
    LINK_OR_URL,
    (_m, label: string | undefined, href: string | undefined, bare: string | undefined) => {
      if (label && href) {
        return `<a href="${href}" style="display:inline-block;margin:4px 0;padding:10px 18px;border-radius:6px;background:${accent};color:#ffffff;text-decoration:none;font-weight:bold">${label}</a>`;
      }
      return `<a href="${bare}" style="color:${accent}">${bare}</a>`;
    },
  );
  const withBold = withLinks.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  return withBold
    .replaceAll("\r\n", "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 16px;line-height:1.5">${p.replaceAll("\n", "<br/>")}</p>`,
    )
    .join("");
}

function bodyToText(rawBody: string): string {
  return rawBody
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1: $2")
    .replace(/\*\*(.+?)\*\*/g, "$1");
}

/** Convierte una URL relativa (p. ej. /api/uploads/...) en absoluta para el email. */
export function absoluteUrl(url: string, baseUrl: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${baseUrl.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
}

export function renderReservationEmail(params: {
  type: TemplateType;
  template?: TemplateOverride | null;
  vars: Record<string, string>;
  venue: EmailVenue;
  baseUrl: string;
}): RenderedEmail {
  const def = EMAIL_TEMPLATE_DEFAULTS[params.type];
  const subjectTpl = params.template?.subject?.trim() || def.subject;
  const bodyTpl = params.template?.body?.trim() || def.body;
  const accent = isSafeColor(params.venue.primaryColor)
    ? params.venue.primaryColor
    : "#1a1a2e";

  const subject = renderCampaignTemplate(subjectTpl, params.vars)
    .replace(/\s+/g, " ")
    .trim();

  const escapedVars = Object.fromEntries(
    Object.entries(params.vars).map(([k, v]) => [k, escapeHtml(v)]),
  );
  const bodyHtml = bodyToHtml(
    renderCampaignTemplate(escapeHtml(bodyTpl), escapedVars),
    accent,
  );

  const imageUrl = params.template?.imageUrl
    ? absoluteUrl(params.template.imageUrl, params.baseUrl)
    : null;
  const imageHtml = imageUrl
    ? `<img src="${escapeHtml(imageUrl)}" alt="" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0;margin-top:8px"/>`
    : "";

  const footerParts = [params.venue.address, params.venue.phone]
    .filter((p): p is string => Boolean(p))
    .map(escapeHtml);

  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5">
<div style="padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#18181b;font-size:15px">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e4e4e7">
<div style="background:${accent};color:#ffffff;padding:16px 24px;font-size:18px;font-weight:bold">${escapeHtml(params.venue.name)}</div>
<div style="padding:24px">${bodyHtml}</div>
${imageHtml}
<div style="padding:16px 24px;font-size:12px;color:#71717a;border-top:1px solid #e4e4e7">${escapeHtml(params.venue.name)}${footerParts.length ? ` · ${footerParts.join(" · ")}` : ""}</div>
</div>
</div>
</body></html>`;

  const text = bodyToText(renderCampaignTemplate(bodyTpl, params.vars));

  return { subject, html, text };
}
