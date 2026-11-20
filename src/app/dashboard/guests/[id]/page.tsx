import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId, STATUS_LABELS } from "@/lib/venue-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NoVenue } from "@/components/dashboard/no-venue";
import { GuestFormDialog } from "@/components/dashboard/guests/guest-form-dialog";
import { DeleteGuestButton } from "@/components/dashboard/guests/delete-guest-button";
import { GuestNoteForm } from "@/components/dashboard/guests/guest-note-form";
import { TagChip } from "@/components/dashboard/guests/modal";
import { CONSENT_SOURCE_LABELS, hasMarketingConsent } from "@/domain/crm/consent";
import { reservationCounts } from "@/domain/crm/guest-service";

export default async function GuestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const venueId = await getActiveVenueId();
  if (!venueId) return <NoVenue />;

  const { id } = await params;
  const guest = await prisma.guest.findFirst({
    where: { id, venueId },
    include: {
      tagAssignments: { include: { tag: true } },
      guestNotes: { orderBy: { createdAt: "desc" }, include: { author: true } },
      reservations: { orderBy: { dateTime: "desc" }, take: 20 },
    },
  });
  if (!guest) notFound();

  const [tags, counts] = await Promise.all([
    prisma.guestTag.findMany({ where: { venueId }, orderBy: { name: "asc" } }),
    reservationCounts([guest.id]),
  ]);
  const tagOptions = tags.map((t) => ({ id: t.id, name: t.name, color: t.color }));
  const guestTags = guest.tagAssignments.map((a) => a.tag);
  const c = counts.get(guest.id) ?? { reservations: 0, noShows: 0 };
  const name = `${guest.firstName} ${guest.lastName ?? ""}`.trim();
  const channels = [
    guest.marketingEmail && "Email",
    guest.marketingSms && "SMS",
    guest.marketingWhatsapp && "WhatsApp",
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <Link href="/dashboard/guests" className="text-sm text-zinc-500 hover:underline">
        ← Clientes
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{name}</h2>
          {guest.company && <p className="text-zinc-500">{guest.company}</p>}
          <div className="mt-2 flex flex-wrap gap-1">
            {guestTags.map((t) => (
              <TagChip key={t.id} tag={t} />
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <GuestFormDialog
            tags={tagOptions}
            triggerLabel="Editar"
            triggerVariant="outline"
            guest={{
              id: guest.id,
              firstName: guest.firstName,
              lastName: guest.lastName,
              email: guest.email,
              phone: guest.phone,
              company: guest.company,
              notes: guest.notes,
              allergies: guest.allergies,
              marketingEmail: guest.marketingEmail,
              marketingSms: guest.marketingSms,
              marketingWhatsapp: guest.marketingWhatsapp,
              tagIds: guestTags.map((t) => t.id),
            }}
          />
          <DeleteGuestButton guestId={guest.id} guestName={name} redirectTo="/dashboard/guests" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Contacto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>Teléfono: {guest.phone ?? "—"}</p>
            <p>Email: {guest.email ?? "—"}</p>
            <p>Alergias: {guest.allergies ?? "—"}</p>
            <p>Notas: {guest.notes ?? "—"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Actividad</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>Reservas: {c.reservations}</p>
            <p>No shows: {c.noShows}</p>
            <p>
              Última visita:{" "}
              {guest.lastVisitAt ? guest.lastVisitAt.toLocaleDateString("es-ES") : "—"}
            </p>
            <p>Cliente desde: {guest.createdAt.toLocaleDateString("es-ES")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Comunicaciones</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>
              Consentimiento:{" "}
              {hasMarketingConsent(guest) ? `Sí (${channels.join(", ")})` : "No"}
            </p>
            <p>
              Último cambio:{" "}
              {guest.marketingConsentAt ? guest.marketingConsentAt.toLocaleString("es-ES") : "—"}
            </p>
            <p>
              Origen:{" "}
              {guest.marketingConsentSource
                ? CONSENT_SOURCE_LABELS[guest.marketingConsentSource]
                : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Notas internas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <GuestNoteForm venueId={venueId} guestId={guest.id} />
          <ul className="divide-y divide-[var(--line)] text-sm">
            {guest.guestNotes.map((n) => (
              <li key={n.id} className="py-2">
                <p>{n.body}</p>
                <p className="text-xs text-zinc-500">
                  {n.createdAt.toLocaleString("es-ES")}
                  {n.author ? ` · ${n.author.name}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Últimas reservas</CardTitle>
        </CardHeader>
        <CardContent>
          {guest.reservations.length === 0 ? (
            <p className="text-sm text-zinc-500">Sin reservas.</p>
          ) : (
            <ul className="divide-y divide-[var(--line)] text-sm">
              {guest.reservations.map((r) => (
                <li key={r.id} className="flex justify-between py-2">
                  <span>
                    {r.dateTime.toLocaleString("es-ES", { timeZone: "Europe/Madrid" })} ·{" "}
                    {r.partySize} pax
                  </span>
                  <span className="text-zinc-500">{STATUS_LABELS[r.status] ?? r.status}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
