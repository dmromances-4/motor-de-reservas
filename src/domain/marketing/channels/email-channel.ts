import { Resend } from "resend";
import { isPlaceholderEmail } from "@/domain/communications/rules";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export async function sendCampaignEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ externalId?: string }> {
  // Clientes de ejemplo (@demo.invalid) o ficticios: nunca se les envía nada.
  if (isPlaceholderEmail(params.to)) {
    return { externalId: `skipped-placeholder-${Date.now()}` };
  }
  if (!resend || !process.env.EMAIL_FROM) {
    console.log("[Campaign Email]", params.to, params.subject);
    return { externalId: `dev-${Date.now()}` };
  }

  const result = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: params.to,
    subject: params.subject,
    html: params.html,
  });

  return { externalId: result.data?.id };
}
