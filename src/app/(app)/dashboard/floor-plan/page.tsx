import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock, PencilRuler, Radio } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { getSettingsAccess } from "@/lib/settings-access";
import { NoVenue } from "@/components/dashboard/no-venue";
import { HelpLink } from "@/components/dashboard/help-link";
import { FloorPlanEditor } from "@/components/floor-plan/floor-plan-editor";
import { LiveFloorMap } from "@/components/floor-plan/live-floor-map";
import { getFloorLayout, getLiveFloor } from "@/domain/floor-plan/floor-plan-service";
import { ROLE_LABELS } from "@/domain/venue/permissions";
import { cn } from "@/lib/utils";

export const metadata = { title: "Mapa de sala" };

export default async function FloorPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const venueId = await getActiveVenueId();
  if (!venueId) return <NoVenue />;

  const [venue, access, params] = await Promise.all([
    prisma.venue.findUnique({ where: { id: venueId }, select: { id: true, slug: true, name: true } }),
    getSettingsAccess(venueId),
    searchParams,
  ]);
  if (!venue) return <NoVenue />;

  const wantsEditor = params.modo === "editor";
  const mode = wantsEditor && access.canEdit ? "editor" : "live";

  const [layout, live] = await Promise.all([
    mode === "editor" ? getFloorLayout(venueId) : null,
    mode === "live" ? getLiveFloor(venueId) : null,
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--ink)]">Mapa de sala</h2>
          <p className="text-sm text-[var(--muted)]">
            {mode === "editor"
              ? "Dibuja las zonas, mesas y elementos del local. Los cambios se aplican al guardar."
              : "Estado de cada mesa en tiempo real: sienta walk-ins, asigna o cambia de mesa y libera."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HelpLink guide="floor-plan" anchor={mode === "editor" ? "editor" : "en-vivo"} />
          <nav aria-label="Modo del mapa" className="flex rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 shadow-soft">
            <ModeLink href="/dashboard/floor-plan" active={mode === "live"} icon={<Radio className="h-4 w-4" />}>
              En vivo
            </ModeLink>
            {access.canEdit ? (
              <ModeLink href="/dashboard/floor-plan?modo=editor" active={mode === "editor"} icon={<PencilRuler className="h-4 w-4" />}>
                Editor
              </ModeLink>
            ) : (
              <span
                aria-disabled
                title="Solo encargados y propietarios pueden editar el plano"
                className="flex h-10 cursor-not-allowed items-center gap-2 rounded-full px-4 text-sm font-semibold text-[var(--muted-2)]"
              >
                <Lock className="h-4 w-4" /> Editor
              </span>
            )}
          </nav>
        </div>
      </div>

      {wantsEditor && !access.canEdit && (
        <p role="status" className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text)]">
          Con tu rol ({access.role ? ROLE_LABELS[access.role] : "sin rol"}) puedes operar la sala en vivo,
          pero no editar el plano. Pídeselo a un encargado o al propietario.
        </p>
      )}

      {mode === "editor" && layout ? (
        <FloorPlanEditor venueId={venueId} initialLayout={layout} />
      ) : live ? (
        <LiveFloorMap venueId={venueId} venueSlug={venue.slug} initial={live} canEdit={access.canEdit} startInWalkIn={params.walkin === "1"} />
      ) : (
        <NoVenue />
      )}
    </div>
  );
}

function ModeLink({
  href,
  active,
  icon,
  children,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
        active ? "bg-[var(--ink)] text-white" : "text-[var(--text)] hover:bg-[var(--bg-2)]",
      )}
    >
      {icon}
      {children}
    </Link>
  );
}
