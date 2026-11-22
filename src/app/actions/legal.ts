"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { recordLegalAcceptance } from "@/domain/auth/legal-acceptance";

/** Acepta condiciones + contrato de encargo desde el asistente de alta. */
export async function acceptLegalAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=/onboarding");
  if (formData.get("acceptLegal") !== "on") redirect("/onboarding?legal=required");
  await recordLegalAcceptance(session.user.id);
  redirect("/onboarding");
}
