import Link from "next/link";
import { redirect } from "next/navigation";
import { Copy } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { getCrmAccess } from "@/lib/crm-access";
import { NoVenue } from "@/components/dashboard/no-venue";
import { Button } from "@/components/ui/button";
import { GuestAvatar } from "@/components/dashboard/guests/guest-avatar";
import { DismissDuplicateButton } from "@/components/dashboard/guests/dismiss-duplicate-button";
import { listDuplicatePairs } from "@/domain/crm/merge-service";
import { DUPLICATE_REASON_LABELS } from "@/domain/crm/duplicates";
import { isPlaceholderEmail } from "@/domain/communications/rules";

export default async function DuplicatesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const venueId = await getActiveVenueId();
  if (!venueId) return <NoVenue />;
  const access = await getCrmAccess(venueId);
  if (!access.canManage) redirect("/dashboard/guests");

  const { total, pairs } = await listDuplicatePairs(venueId, 100);
  const ids = [...new Set(pairs.flatMap((p) => [p.a, p.b]))];
  const guests = await prisma.guest.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      visitCount: true,
      createdAt: true,
    },
  });
  const byId = new Map(guests.map((g) => [g.id, g]));

  return (
    <div className="space-y-6">
      <Link href="/dashboard/guests" className="text-sm text-[var(--muted)] hover:underline">
        ← Clientes
      </Link>
      <div>
        <h2 className="font-display text-2xl font-bold text-[var(--ink)]">Posibles duplicados</h2>
        <p className="max-w-2xl text-[var(--muted)]">
          Clientes con el mismo teléfono o email (normalizados) o con un nombre muy parecido. Compara y fusiona: las
          reservas, notas y etiquetas pasan al cliente que conserves.
        </p>
      </div>

      {pairs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line-strong)] bg-[var(--surface)] p-10 text-center">
          <Copy className="mx-auto h-8 w-8 text-[var(--muted-2)]" aria-hidden />
          <p className="mt-3 font-medium text-[var(--ink)]">No hay duplicados pendientes</p>
          <p className="text-sm text-[var(--muted)]">Tu base de clientes está limpia.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-[var(--muted)]">
            {total} {total === 1 ? "pareja" : "parejas"}
            {total > pairs.length ? ` (se muestran las ${pairs.length} más probables)` : ""}
          </p>
          <ul className="space-y-3">
            {pairs.map((p) => {
              const a = byId.get(p.a);
              const b = byId.get(p.b);
              if (!a || !b) return null;
              return (
                <li
                  key={`${p.a}|${p.b}`}
                  className="flex flex-col gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft md:flex-row md:items-center"
                >
                  <div className="grid flex-1 gap-3 sm:grid-cols-2">
                    {[a, b].map((g) => (
                      <div key={g.id} className="flex min-w-0 items-center gap-3">
                        <GuestAvatar id={g.id} firstName={g.firstName} lastName={g.lastName} />
                        <div className="min-w-0 text-sm">
                          <Link href={`/dashboard/guests/${g.id}`} className="font-medium text-[var(--ink)] hover:underline">
                            {`${g.firstName} ${g.lastName ?? ""}`.trim()}
                          </Link>
                          <p className="truncate text-xs text-[var(--muted)]">
                            {[g.phone, g.email && !isPlaceholderEmail(g.email) ? g.email : null].filter(Boolean).join(" · ") ||
                              "Sin contacto"}
                          </p>
                          <p className="text-xs text-[var(--muted-2)]">
                            {g.visitCount} {g.visitCount === 1 ? "visita" : "visitas"} · alta {g.createdAt.toLocaleDateString("es-ES")}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-end">
                    <div className="flex flex-wrap gap-1">
                      {p.reasons.map((r) => (
                        <span key={r} className="rounded-full bg-[var(--indigo-soft)] px-2 py-0.5 text-xs font-medium text-[var(--indigo-deep)]">
                          {DUPLICATE_REASON_LABELS[r]}
                        </span>
                      ))}
                      <span className="rounded-full bg-[var(--bg-2)] px-2 py-0.5 text-xs font-semibold tabular-nums text-[var(--text)]" title="Confianza">
                        {p.score}%
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <DismissDuplicateButton a={p.a} b={p.b} />
                      <Button asChild size="sm">
                        <Link href={`/dashboard/guests/duplicates/compare?a=${p.a}&b=${p.b}`}>Comparar y fusionar</Link>
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
