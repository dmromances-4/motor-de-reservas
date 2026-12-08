import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AccountSecurity } from "@/components/auth/account-security";
import { ROLE_LABELS, type VenueRole } from "@/domain/venue/permissions";
import { getActiveVenueId } from "@/lib/venue-context";
import { getSettingsAccess } from "@/lib/settings-access";
import { isChecklistDismissed } from "@/domain/onboarding/onboarding-service";
import { RestoreChecklistButton } from "@/components/onboarding/restore-checklist-button";

export const metadata = { title: "Mi cuenta" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Ajustes de usuario del equipo: datos, locales, contraseña y Google. */
export default async function StaffAccountPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=/dashboard/account");
  const google = (await searchParams).google;
  // "Primeros pasos" oculto en el local activo: se puede volver a mostrar desde aquí.
  const venueId = await getActiveVenueId();
  const canRestoreChecklist =
    venueId !== null && (await getSettingsAccess(venueId)).canEdit && (await isChecklistDismissed(venueId));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[var(--ink)]">Mi cuenta</h2>
        <p className="text-sm text-[var(--muted)]">Tus datos de acceso al panel.</p>
      </div>

      <section
        aria-labelledby="sec-datos"
        className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6"
      >
        <h2 id="sec-datos" className="font-display text-base font-semibold text-[var(--ink)]">
          Tus datos
        </h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--muted)]">Nombre</dt>
            <dd className="font-medium text-[var(--ink)]">{session.user.name}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-[var(--muted)]">Email</dt>
            <dd className="truncate font-medium text-[var(--ink)]">{session.user.email}</dd>
          </div>
        </dl>
        {session.user.isSuperAdmin && (
          <p className="mt-5 text-sm">
            <Link href="/dashboard/admin" className="font-semibold text-[var(--teal-deep)] underline-offset-4 hover:underline">
              Super admin: crear y configurar locales para clientes
            </Link>
          </p>
        )}
        <div className="mt-5">
          <p className="text-xs text-[var(--muted)]">Locales</p>
          {session.user.memberships.length === 0 ? (
            <p className="mt-1 text-sm text-[var(--text)]">
              {session.user.isSuperAdmin ? "Superadmin de la plataforma." : "Todavía no formas parte de ningún local."}
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
              {session.user.memberships.map((m) => (
                <li key={m.venueId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="truncate font-medium text-[var(--ink)]">{m.venueName}</span>
                  <span className="shrink-0 rounded-full bg-[var(--bg-2)] px-2.5 py-0.5 text-xs text-[var(--text)]">
                    {ROLE_LABELS[m.role as VenueRole]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {canRestoreChecklist && venueId && (
          <div className="mt-5 flex flex-col gap-2 rounded-xl bg-[var(--bg-2)] px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[var(--text)]">Ocultaste la guía «Primeros pasos» del panel.</p>
            <RestoreChecklistButton venueId={venueId} />
          </div>
        )}
      </section>

      <AccountSecurity
        userId={session.user.id}
        returnPath="/dashboard/account"
        googleFlash={Array.isArray(google) ? google[0] : google}
      />
    </div>
  );
}
