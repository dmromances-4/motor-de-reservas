import { getSettingsContext } from "@/lib/settings-context";
import { getAvailabilityRules } from "@/domain/venue/booking-rules-db";
import { AvailabilityRulesForm } from "@/components/settings/availability-rules-form";

export default async function AvailabilitySettingsPage() {
  const ctx = await getSettingsContext();
  if (!ctx) return null;
  const rules = await getAvailabilityRules(ctx.venue.id);
  if (!rules) return null;
  return <AvailabilityRulesForm venueId={ctx.venue.id} rules={rules} readOnly={!ctx.access.canEdit} />;
}
