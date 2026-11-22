import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listVenuesForAdmin } from "@/domain/onboarding/onboarding-service";
import { STEP_LABELS, isOnboardingStep } from "@/domain/onboarding/steps";
import { openVenueWizardAction } from "@/app/actions/onboarding";
import { CreateClientVenueForm } from "@/components/onboarding/admin/create-client-venue-form";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Locales · Super admin" };

const dateFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" });

export default async function AdminVenuesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!session.user.isSuperAdmin) redirect("/dashboard");

  const venues = await listVenuesForAdmin();

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[var(--teal-deep)]">Super admin</p>
        <h2 className="font-display mt-1.5 text-3xl font-semibold leading-none text-[var(--ink)]">Locales</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Da de alta un restaurante para un cliente, configúralo con el asistente y envíale la invitación de propietario.
        </p>
      </header>

      <CreateClientVenueForm />

      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-soft">
        <h3 className="font-display border-b border-[var(--line)] px-5 py-4 text-base font-semibold text-[var(--ink)]">
          Últimos locales ({venues.length})
        </h3>
        <ul className="divide-y divide-[var(--line)]">
          {venues.map((v) => {
            const step = v.onboardingStep;
            const status =
              step === null
                ? { label: "Anterior al asistente", tone: "bg-[var(--bg-2)] text-[var(--text)]" }
                : step === "done"
                  ? { label: "Configurado", tone: "bg-[var(--teal-soft)] text-[var(--teal-deep)]" }
                  : {
                      label: `Asistente: ${isOnboardingStep(step) ? STEP_LABELS[step].short : step}`,
                      tone: "bg-amber-50 text-amber-800",
                    };
            return (
              <li key={v.id} className="flex flex-col gap-3 px-5 py-3.5 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--ink)]">
                    {v.name}
                    {v.city ? <span className="font-normal text-[var(--muted)]"> · {v.city}</span> : null}
                  </p>
                  <p className="truncate text-xs text-[var(--muted)]">
                    /{v.slug} · alta {dateFmt.format(new Date(v.createdAt))} · {v.reservations} reservas ·{" "}
                    {v.owners.length
                      ? `propietario: ${v.owners.join(", ")}`
                      : v.pendingOwnerEmail
                        ? `invitado: ${v.pendingOwnerEmail}`
                        : "sin propietario"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${status.tone}`}>{status.label}</span>
                  <form action={openVenueWizardAction.bind(null, v.id)}>
                    <Button size="sm" variant="outline" type="submit">
                      Abrir asistente
                    </Button>
                  </form>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/book/${v.slug}`} target="_blank">
                      Widget
                    </Link>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
