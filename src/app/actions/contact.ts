"use server";

import { headers } from "next/headers";
import { clientIpFromHeaders } from "@/lib/security-log";
import { readContactForm, submitContact, type ContactResult } from "@/domain/contact/contact-service";
import { sendContactEmail } from "@/domain/notifications/service";

export type ContactFormState = ContactResult | null;

/** Formulario de contacto de la landing (useActionState). */
export async function submitContactAction(
  _prev: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const ip = clientIpFromHeaders(await headers());
  return submitContact(readContactForm(formData), { ip, send: sendContactEmail });
}
