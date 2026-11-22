import { Resend } from "resend";
import { isPlaceholderEmail } from "@/domain/communications/rules";
import { emailFrom } from "@/lib/brand";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export async function sendCampaignEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** List-Unsubscribe y List-Unsubscribe-Post (baja en un clic, RFC 8058). */
  headers: Record<string, string>;
}): Promise<{ externalId?: string }> {
  // Segunda barrera: a clientes de ejemplo (@demo.invalid) o ficticios nunca
  // se les envía nada (la campaña ya los descarta antes).
  if (isPlaceholderEmail(params.to)) {
    throw new Error("PLACEHOLDER_EMAIL");
  }
  const from = emailFrom();
  if (!resend || !from) {
    console.log(
      `[Campaign Email] (sin RESEND_API_KEY, no se envía) To: ${params.to}\nSubject: ${params.subject}\n${Object.entries(params.headers)
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n")}\n${params.text}`,
    );
    return { externalId: `dev-${Date.now()}` };
  }

  const result = await resend.emails.send({
    from,
    to: params.to,
    subject: params.subject,
    html: params.html,
    text: params.text,
    headers: params.headers,
  });
  if (result.error) throw new Error(result.error.message);

  return { externalId: result.data?.id };
}
