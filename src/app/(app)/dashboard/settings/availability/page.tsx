import { getSettingsContext } from "@/lib/settings-context";
import { getAvailabilityRules } from "@/domain/venue/booking-rules-db";
import { AvailabilityRulesForm } from "@/components/settings/availability-rules-form";
import { HelpLink } from "@/components/dashboard/help-link";

export default async function AvailabilitySettingsPage() {
  const ctx = await getSettingsContext();
  if (!ctx) return null;
  const rules = await getAvailabilityRules(ctx.venue.id);
  if (!rules) return null;
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <HelpLink guide="availability" />
      </div>
      <AvailabilityRulesForm venueId={ctx.venue.id} rules={rules} readOnly={!ctx.access.canEdit} />
    </div>
  );
}
