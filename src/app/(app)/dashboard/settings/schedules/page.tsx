import { formatInTimeZone } from "date-fns-tz";
import { getSettingsContext } from "@/lib/settings-context";
import { listServicesWithSchedules } from "@/domain/venue/schedules-db";
import { ServicesEditor } from "@/components/settings/services-editor";
import { ExceptionsCalendar } from "@/components/settings/exceptions-calendar";

export default async function SchedulesSettingsPage() {
  const ctx = await getSettingsContext();
  if (!ctx) return null;
  const services = await listServicesWithSchedules(ctx.venue.id);
  const readOnly = !ctx.access.canEdit;

  return (
    <div className="space-y-6">
      <ServicesEditor
        venueId={ctx.venue.id}
        readOnly={readOnly}
        services={services.map((s) => ({
          id: s.id,
          name: s.name,
          durationMinutes: s.durationMinutes,
          slotIntervalMinutes: s.slotIntervalMinutes,
          color: s.color,
          isActive: s.isActive,
          schedules: s.schedules.map((d) => ({
            dayOfWeek: d.dayOfWeek,
            openTime: d.openTime,
            closeTime: d.closeTime,
            lastBookingTime: d.lastBookingTime,
            isActive: d.isActive,
          })),
        }))}
      />
      <ExceptionsCalendar
        venueId={ctx.venue.id}
        timezone={ctx.venue.timezone}
        readOnly={readOnly}
        today={formatInTimeZone(new Date(), ctx.venue.timezone, "yyyy-MM-dd")}
        services={services
          .filter((s) => s.isActive)
          .map((s) => ({
            id: s.id,
            name: s.name,
            color: s.color,
            activeDays: s.schedules.filter((d) => d.isActive).map((d) => d.dayOfWeek),
          }))}
      />
    </div>
  );
}
