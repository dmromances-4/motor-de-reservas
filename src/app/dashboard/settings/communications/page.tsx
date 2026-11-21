import { getSettingsContext } from "@/lib/settings-context";
import { prisma } from "@/lib/prisma";
import { CommunicationsSettings } from "@/components/dashboard/communications-settings";
import { getCommunicationsData } from "@/app/actions/communications";
import { appBaseUrl } from "@/lib/google";

export default async function CommunicationsSettingsPage() {
  const ctx = await getSettingsContext();
  if (!ctx) return null;
  const venue = await prisma.venue.findUniqueOrThrow({
    where: { id: ctx.venue.id },
    select: { id: true, name: true, primaryColor: true, address: true, phone: true, timezone: true },
  });
  const communications = await getCommunicationsData(venue.id);
  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6">
      <h3 className="font-display mb-1 text-base font-semibold text-[var(--ink)]">Comunicaciones</h3>
      <p className="mb-5 text-sm text-[var(--muted)]">
        Emails al cliente, validación manual de reservas, grupos y reconfirmación.
      </p>
      <fieldset disabled={!ctx.access.canEdit} className="min-w-0">
        <CommunicationsSettings
          venue={venue}
          baseUrl={appBaseUrl()}
          templates={communications.templates}
          settings={communications.settings}
        />
      </fieldset>
    </section>
  );
}
