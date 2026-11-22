import { z } from "zod";
import { rateLimitAll } from "@/lib/rate-limit";

/**
 * Formulario de contacto de la landing (restaurantes interesados).
 * - Validación con zod (los mensajes son códigos; la UI los traduce).
 * - Honeypot: el campo oculto `website` lo rellenan los bots → respondemos OK
 *   sin enviar nada (para no darles pistas).
 * - Rate limit por IP y por email.
 * - El envío real lo hace `send` (sendContactEmail en notifications/service).
 */

export const CONTACT_FIELDS = ["name", "venue", "email", "phone", "message"] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];

export const contactSchema = z.object({
  name: z.string().trim().min(2, "name").max(100, "name"),
  venue: z.string().trim().min(2, "venue").max(120, "venue"),
  email: z.string().trim().toLowerCase().max(200, "email").email("email"),
  phone: z
    .string()
    .trim()
    .max(30, "phone")
    .regex(/^[+()\d\s.-]*$/, "phone")
    .refine((v) => v === "" || v.replace(/\D/g, "").length >= 6, "phone")
    .optional()
    .default(""),
  message: z.string().trim().min(10, "message").max(4000, "message"),
  lang: z.enum(["ca", "es", "en"]).catch("ca"),
});

export type ContactInput = z.infer<typeof contactSchema>;

export type ContactResult =
  | { ok: true; delivered: boolean }
  | { ok: false; error: "validation"; fields: ContactField[] }
  | { ok: false; error: "rate_limited" }
  | { ok: false; error: "send_failed" };

export const CONTACT_RATE_LIMITS = {
  perIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  perEmail: { limit: 3, windowMs: 60 * 60 * 1000 },
};

/** Convierte un FormData (o un objeto) en la entrada cruda del formulario. */
export function readContactForm(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of [...CONTACT_FIELDS, "lang", "website"]) {
    const v = form.get(key);
    out[key] = typeof v === "string" ? v : "";
  }
  return out;
}

export async function submitContact(
  raw: Record<string, unknown>,
  ctx: { ip: string; send: (input: ContactInput) => Promise<{ delivered: boolean }> },
): Promise<ContactResult> {
  // Honeypot: los humanos no ven este campo.
  if (typeof raw.website === "string" && raw.website.trim() !== "") {
    console.warn(`[contact] honeypot activado (ip ${ctx.ip}); mensaje descartado`);
    return { ok: true, delivered: false };
  }

  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) {
    const fields = new Set<ContactField>();
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && (CONTACT_FIELDS as readonly string[]).includes(key)) {
        fields.add(key as ContactField);
      }
    }
    return { ok: false, error: "validation", fields: [...fields] };
  }

  const limited = rateLimitAll([
    { key: `contact:ip:${ctx.ip}`, ...CONTACT_RATE_LIMITS.perIp },
    { key: `contact:email:${parsed.data.email}`, ...CONTACT_RATE_LIMITS.perEmail },
  ]);
  if (!limited.success) return { ok: false, error: "rate_limited" };

  try {
    const { delivered } = await ctx.send(parsed.data);
    return { ok: true, delivered };
  } catch (error) {
    console.error("[contact] error enviando el mensaje", error);
    return { ok: false, error: "send_failed" };
  }
}
