import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { PushNotificationsButton } from "@/components/dashboard/push-notifications-button";
import { getVapidPublicKey } from "@/domain/push/config";
import { GuestQuickSearch } from "@/components/dashboard/guests/guest-quick-search";
import { DashboardShell } from "@/components/dashboard/shell/dashboard-shell";
import { VenueSwitcher, type VenueOption } from "@/components/dashboard/shell/venue-switcher";
import { UserMenu } from "@/components/dashboard/shell/user-menu";
import { visibleNav } from "@/domain/dashboard/navigation";
import { ROLE_LABELS, type VenueRole } from "@/domain/venue/permissions";
import { getEmailVerificationState } from "@/domain/auth/email-verification";
import { EmailVerificationBanner } from "@/components/auth/email-verification-banner";
import { panelHelpHref } from "@/content/help";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { memberships, isSuperAdmin } = session.user;
  const activeVenueId = await getActiveVenueId();
  const membership = memberships.find((m) => m.venueId === activeVenueId) ?? null;
  const role = (membership?.role as VenueRole | undefined) ?? null;

  const venues: VenueOption[] = memberships.map((m) => ({
    id: m.venueId,
    name: m.venueName,
    roleLabel: ROLE_LABELS[m.role as VenueRole] ?? null,
  }));
  let active: VenueOption | null = venues.find((v) => v.id === activeVenueId) ?? null;
  let activeSlug = membership?.venueSlug ?? null;
  // Superadmin mirando un local del que no es miembro (cookie activeVenueId).
  if (!active && activeVenueId && isSuperAdmin) {
    const v = await prisma.venue.findUnique({ where: { id: activeVenueId }, select: { name: true, slug: true } });
    if (v) {
      active = { id: activeVenueId, name: v.name, roleLabel: ROLE_LABELS.SUPER_ADMIN };
      activeSlug = v.slug;
      venues.unshift(active);
    }
  }

  const hasVenue = Boolean(membership || isSuperAdmin);
  const verification = await getEmailVerificationState(session.user.id);

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <DashboardShell
      groups={visibleNav({ role, isSuperAdmin })}
      venueSwitcher={<VenueSwitcher active={active} venues={venues} />}
      headerActions={
        <>
          {hasVenue && <GuestQuickSearch />}
          {hasVenue && <PushNotificationsButton publicKey={getVapidPublicKey()} />}
          <UserMenu
            name={session.user.name ?? null}
            email={session.user.email ?? ""}
            widgetHref={activeSlug ? `/book/${activeSlug}` : null}
            helpHref={panelHelpHref()}
            isSuperAdmin={isSuperAdmin}
            signOutAction={signOutAction}
          />
        </>
      }
    >
      {verification && !verification.verified && (
        <EmailVerificationBanner
          email={verification.email}
          blockedActions="Hasta entonces no podrás invitar a tu equipo ni lanzar campañas."
        />
      )}
      {children}
    </DashboardShell>
  );
}
