import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getSettingsContext } from "@/lib/settings-context";
import { NoVenue } from "@/components/dashboard/no-venue";
import { SettingsNav } from "@/components/settings/settings-nav";
import { ReadOnlyBanner } from "@/components/settings/form-kit";
import { ROLE_LABELS } from "@/domain/venue/permissions";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const ctx = await getSettingsContext();
  if (!ctx) return <NoVenue />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--ink)]">Ajustes</h2>
          <p className="text-sm text-[var(--muted)]">Configura {ctx.venue.name}: horarios, reglas de reserva, políticas y widget.</p>
        </div>
        {ctx.access.role && (
          <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text)]">
            Tu rol: {ROLE_LABELS[ctx.access.role]}
          </span>
        )}
      </div>
      {!ctx.access.canEdit && <ReadOnlyBanner />}
      <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="min-w-0">
          <SettingsNav />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
