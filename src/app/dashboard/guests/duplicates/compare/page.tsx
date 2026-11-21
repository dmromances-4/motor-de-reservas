import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveVenueId } from "@/lib/venue-context";
import { getCrmAccess } from "@/lib/crm-access";
import { NoVenue } from "@/components/dashboard/no-venue";
import { MergeCompare, type CompareGuest } from "@/components/dashboard/guests/merge-compare";
import { DismissDuplicateButton } from "@/components/dashboard/guests/dismiss-duplicate-button";
import { LANGUAGE_LABELS } from "@/components/dashboard/guests/guest-form-dialog";
import { loadMergeComparison } from "@/domain/crm/merge-service";
import { isPlaceholderEmail } from "@/domain/communications/rules";

type Loaded = NonNullable<Awaited<ReturnType<typeof loadMergeComparison>>>["a"];

const dayLabel = (d: Date | null) =>
  d ? d.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : null;

function toCompare(g: Loaded): CompareGuest {
  return {
    id: g.id,
    firstName: g.firstName,
    lastName: g.lastName,
    values: {
      firstName: g.firstName,
      lastName: g.lastName,
      email: g.email && !isPlaceholderEmail(g.email) ? g.email : null,
      phone: g.phone,
      company: g.company,
      preferredLanguage: g.preferredLanguage ? (LANGUAGE_LABELS[g.preferredLanguage] ?? g.preferredLanguage) : null,
      birthday: dayLabel(g.birthday),
      anniversary: dayLabel(g.anniversary),
    },
    reservations: g._count.reservations,
    notes: g._count.guestNotes,
    visits: g.visitCount,
    createdAt: g.createdAt.toISOString(),
    tags: g.tagAssignments.filter((t) => t.source === "MANUAL").map((t) => ({ id: t.tag.id, name: t.tag.name, color: t.tag.color })),
  };
}

export default async function CompareDuplicatesPage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const venueId = await getActiveVenueId();
  if (!venueId) return <NoVenue />;
  const access = await getCrmAccess(venueId);
  if (!access.canManage) redirect("/dashboard/guests");

  const { a, b } = await searchParams;
  if (!a || !b) notFound();
  const data = await loadMergeComparison(venueId, a, b);
  if (!data) notFound();

  return (
    <div className="space-y-6">
      <Link href="/dashboard/guests/duplicates" className="text-sm text-[var(--muted)] hover:underline">
        ← Duplicados
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--ink)]">Comparar y fusionar</h2>
          <p className="text-[var(--muted)]">Elige la ficha que se conserva y, en los campos distintos, qué dato mantener.</p>
        </div>
        <DismissDuplicateButton a={a} b={b} redirectTo="/dashboard/guests/duplicates" />
      </div>
      <MergeCompare a={toCompare(data.a)} b={toCompare(data.b)} />
    </div>
  );
}
