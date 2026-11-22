import { escapeHtml } from "@/domain/communications/render";
import { isPlaceholderEmail } from "@/domain/communications/rules";
import { canReceiveCampaign, type ConsentFlags, type MarketingChannel } from "@/domain/crm/consent";

/**
 * Reglas y formato de cada mensaje de campaña (funciones puras).
 */

export type CampaignGuest = ConsentFlags & {
  email: string | null;
  phone: string | null;
  anonymizedAt?: Date | null;
};

export type CampaignSkipReason = "NO_CONSENT" | "PLACEHOLDER_EMAIL" | "ANONYMIZED";

/**
 * Por qué NO se envía a este cliente por este canal (null = se envía).
 * Nunca sin consentimiento expreso del canal (marketingEmail / marketingSms /
 * marketingWhatsapp = true) ni a emails ficticios (@demo.invalid, *.local…).
 */
export function campaignSkipReason(guest: CampaignGuest, channel: MarketingChannel): CampaignSkipReason | null {
  if (guest.anonymizedAt) return "ANONYMIZED";
  if (!canReceiveCampaign(guest, channel)) return "NO_CONSENT";
  if (channel === "EMAIL" && isPlaceholderEmail(guest.email!)) return "PLACEHOLDER_EMAIL";
  return null;
}

/** Email comercial: cuerpo escapado + pie con enlace de baja visible. */
export function renderCampaignEmail(params: {
  body: string;
  venueName: string;
  unsubscribeUrl: string;
}): { html: string; text: string } {
  const url = escapeHtml(params.unsubscribeUrl);
  const venue = escapeHtml(params.venueName);
  const paragraphs = escapeHtml(params.body)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.5">${p.replace(/\n/g, "<br/>")}</p>`)
    .join("");
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#f4f4f5">
<div style="padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#18181b;font-size:15px">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e4e4e7">
<div style="background:#1a1a2e;color:#ffffff;padding:16px 24px;font-size:18px;font-weight:bold">${venue}</div>
<div style="padding:24px">${paragraphs}</div>
<div style="padding:16px 24px;font-size:12px;line-height:1.5;color:#71717a;border-top:1px solid #e4e4e7">Recibes este email porque aceptaste recibir novedades de ${venue}. <a href="${url}" style="color:#1a1a2e">Darme de baja</a> de estos emails.</div>
</div>
</div>
</body></html>`;
  const text = [
    params.body,
    "",
    "—",
    `Recibes este email porque aceptaste recibir novedades de ${params.venueName}.`,
    `Darme de baja: ${params.unsubscribeUrl}`,
  ].join("\n");
  return { html, text };
}

/** SMS / WhatsApp comercial: añade el enlace de baja al final. */
export function withUnsubscribeLine(body: string, unsubscribeUrl: string): string {
  return `${body}\n\nBaja: ${unsubscribeUrl}`;
}
