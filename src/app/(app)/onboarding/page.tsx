import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveVenueId } from "@/lib/venue-context";
import { getSettingsAccess } from "@/lib/settings-access";
import { hasServerMapsKey } from "@/lib/google";
import { getWizardData } from "@/domain/onboarding/onboarding-service";
import { OnboardingWizard } from "@/components/onboarding/wizard/onboarding-wizard";
import { LegalAcceptanceGate } from "@/components/onboarding/legal-acceptance-gate";
import { needsLegalAcceptance } from "@/domain/auth/legal-acceptance";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Configura tu restaurante",
  robots: { index: false },
};

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=/onboarding");
  if (session.user.accountType === "DINER") redirect("/account");

  const params = await searchParams;

  // Condiciones + contrato de encargo: obligatorios para quien da de alta el
  // restaurante (cuenta sin local o propietario). El equipo invitado no.
  if (!session.user.isSuperAdmin) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        legalAcceptedAt: true,
        legalVersion: true,
        memberships: { select: { role: true } },
      },
    });
    const contracting = !user || user.memberships.length === 0 || user.memberships.some((m) => m.role === "OWNER");
    if (user && contracting && needsLegalAcceptance(user)) {
      return <LegalAcceptanceGate missing={params.legal === "required"} />;
    }
  }
  const requested = typeof params.venue === "string" ? params.venue : null;
  const canOpenRequested =
    requested &&
    (session.user.isSuperAdmin || session.user.memberships.some((m) => m.venueId === requested));
  const venueId = canOpenRequested ? requested : await getActiveVenueId();

  let data = null;
  if (venueId) {
    const access = await getSettingsAccess(venueId);
    // El personal de sala no configura el local: al panel.
    if (!access.canEdit) redirect("/dashboard");
    data = await getWizardData(venueId);
  }

  return (
    <OnboardingWizard
      initialData={data}
      placesEnabled={hasServerMapsKey()}
      userName={session.user.name?.split(" ")[0] ?? ""}
      isSuperAdmin={session.user.isSuperAdmin}
    />
  );
}
