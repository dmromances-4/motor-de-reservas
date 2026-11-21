import { prisma } from "@/lib/prisma";
import { getSettingsContext } from "@/lib/settings-context";
import { PoliciesForm } from "@/components/settings/policies-form";

export default async function PoliciesSettingsPage() {
  const ctx = await getSettingsContext();
  if (!ctx) return null;
  const venue = await prisma.venue.findUniqueOrThrow({
    where: { id: ctx.venue.id },
    select: {
      cancellationHours: true,
      guaranteeMode: true,
      depositPerPersonCents: true,
      guaranteeMinPartySize: true,
      guaranteeDates: true,
      noShowFeeCents: true,
      termsText: true,
      depositAmountCents: true,
      marketplaceCommissionBps: true,
      currency: true,
    },
  });
  return (
    <PoliciesForm
      venueId={ctx.venue.id}
      policies={venue}
      readOnly={!ctx.access.canEdit}
      stripeConfigured={Boolean(process.env.STRIPE_SECRET_KEY)}
    />
  );
}
