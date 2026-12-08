import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertTriangle,
  Cake,
  Crown,
  Fingerprint,
  Globe,
  Heart,
  Mail,
  Phone,
  Sparkles,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { getCrmAccess } from "@/lib/crm-access";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NoVenue } from "@/components/dashboard/no-venue";
import { GuestFormDialog } from "@/components/dashboard/guests/guest-form-dialog";
import { languageLabel } from "@/domain/crm/languages";
import { DeleteGuestButton } from "@/components/dashboard/guests/delete-guest-button";
import { TagChip } from "@/components/dashboard/guests/modal";
import { GuestAvatar } from "@/components/dashboard/guests/guest-avatar";
import { GuestAlertChips } from "@/components/dashboard/guests/guest-alerts";
import { GuestTimeline } from "@/components/dashboard/guests/guest-timeline";
import { GuestNotesPanel } from "@/components/dashboard/guests/guest-notes-panel";
import { PreferencesDialog } from "@/components/dashboard/guests/preferences-dialog";
import { GdprActions } from "@/components/dashboard/guests/gdpr-actions";
import { NewReservationButton } from "@/components/dashboard/guests/new-reservation-dialog";
import { StatusPill } from "@/components/dashboard/status-legend";
import { CONSENT_SOURCE_LABELS, hasMarketingConsent } from "@/domain/crm/consent";
import { getGuestProfile } from "@/domain/crm/profile-service";
import { duplicatesOf } from "@/domain/crm/merge-service";
import { formatCents, SOURCE_LABELS } from "@/domain/crm/guest-stats";
import { DUPLICATE_REASON_LABELS } from "@/domain/crm/duplicates";
import {
  ACCESSIBILITY,
  ALLERGENS,
  DIETS,
  hasAnyPreference,
  INTOLERANCES,
  OCCASIONS,
} from "@/domain/crm/preferences";
import { isPlaceholderEmail } from "@/domain/communications/rules";

const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const dayMonth = (d: Date) =>
  d.toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone: "UTC" });

function Kpi({
  label,
  value,
  hint,
  tone,
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "danger";
  href?: string;
}) {
  const inner = (
    <>
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted-2)]">{label}</p>
      <p
        className={`font-display mt-1 truncate text-xl font-semibold ${tone === "danger" ? "text-red-600" : "text-[var(--ink)]"}`}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate text-xs text-[var(--muted)]">{hint}</p>}
    </>
  );
  const cls = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft";
  return href ? (
    <Link href={href} className={`${cls} block transition-colors hover:border-[var(--teal)]`}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function PrefRow({ label, values, danger }: { label: string; values: string[]; danger?: boolean }) {
  if (!values.length) return null;
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-[var(--muted-2)]">{label}</dt>
      <dd className={`mt-0.5 text-sm ${danger ? "font-medium text-red-700" : "text-[var(--text)]"}`}>
        {values.join(", ")}
      </dd>
    </div>
  );
}

export default async function GuestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const venueId = await getActiveVenueId();
  if (!venueId) return <NoVenue />;
  const access = await getCrmAccess(venueId);

  const { id } = await params;
  const profile = await getGuestProfile(venueId, id);
  if (!profile) notFound();
  const { guest, tags, stats, timeline, preferences, alerts, usualZone, notes } = profile;

  const [venue, manualTags, duplicates] = await Promise.all([
    prisma.venue.findUnique({
      where: { id: venueId },
      select: { timezone: true, zones: { select: { name: true }, orderBy: { sortOrder: "asc" } } },
    }),
    prisma.guestTag.findMany({ where: { venueId, autoRule: null }, orderBy: { name: "asc" } }),
    access.canManage ? duplicatesOf(venueId, guest.id) : Promise.resolve([]),
  ]);
  const tz = venue?.timezone ?? "Europe/Madrid";
  const dateFmt = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: tz });
  const dateTimeFmt = new Intl.DateTimeFormat("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz,
  });

  const name = `${guest.firstName} ${guest.lastName ?? ""}`.trim();
  const anonymized = !!guest.anonymizedAt;
  const vip = guest.isVip || tags.some((t) => t.autoRule === "VIP");
  const email = guest.email && !isPlaceholderEmail(guest.email) ? guest.email : null;
  const channels = [
    guest.marketingEmail && "Email",
    guest.marketingSms && "SMS",
    guest.marketingWhatsapp && "WhatsApp",
  ].filter(Boolean) as string[];
  const duplicateNames = duplicates.length
    ? await prisma.guest.findMany({
        where: { id: { in: duplicates.map((d) => (d.a === guest.id ? d.b : d.a)) } },
        select: { id: true, firstName: true, lastName: true },
      })
    : [];

  return (
    <div className="space-y-6">
      <Link href="/dashboard/guests" className="text-sm text-[var(--muted)] hover:underline">
        ← Clientes
      </Link>

      {anonymized && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Fingerprint className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <p>
            Cliente anonimizado el {dateFmt.format(guest.anonymizedAt!)} (derecho al olvido). Se conservan sus
            reservas y estadísticas sin datos personales.
          </p>
        </div>
      )}

      {/* Cabecera */}
      <Card>
        <CardContent className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 gap-4">
            <GuestAvatar id={guest.id} firstName={guest.firstName} lastName={guest.lastName} size="lg" vip={vip} />
            <div className="min-w-0 space-y-2">
              <div>
                <h2 className="font-display flex flex-wrap items-center gap-2 text-2xl font-bold text-[var(--ink)]">
                  <span className="break-words">{name}</span>
                  {vip && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
                      <Crown className="h-3.5 w-3.5" aria-hidden /> VIP
                    </span>
                  )}
                </h2>
                {guest.company && <p className="text-[var(--muted)]">{guest.company}</p>}
              </div>
              {tags.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="Etiquetas">
                  {tags.map((t) => (
                    <li
                      key={t.id}
                      title={t.source === "AUTO" ? `Automática: ${t.reason ?? ""}` : "Etiqueta manual"}
                    >
                      <TagChip tag={{ name: t.source === "AUTO" ? `✦ ${t.name}` : t.name, color: t.color }} />
                    </li>
                  ))}
                </ul>
              )}
              <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-[var(--text)]">
                {guest.phone && (
                  <li className="flex items-center gap-1.5">
                    <Phone className="h-4 w-4 text-[var(--muted-2)]" aria-hidden />
                    <a href={`tel:${guest.phone}`} className="hover:underline">
                      {guest.phone}
                    </a>
                  </li>
                )}
                {email && (
                  <li className="flex min-w-0 items-center gap-1.5">
                    <Mail className="h-4 w-4 shrink-0 text-[var(--muted-2)]" aria-hidden />
                    <a href={`mailto:${email}`} className="truncate hover:underline">
                      {email}
                    </a>
                  </li>
                )}
                {guest.preferredLanguage && (
                  <li className="flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-[var(--muted-2)]" aria-hidden />
                    {languageLabel(guest.preferredLanguage)}
                  </li>
                )}
                {guest.birthday && (
                  <li className="flex items-center gap-1.5">
                    <Cake className="h-4 w-4 text-[var(--muted-2)]" aria-hidden />
                    Cumple el {dayMonth(guest.birthday)}
                  </li>
                )}
                {guest.anniversary && (
                  <li className="flex items-center gap-1.5">
                    <Heart className="h-4 w-4 text-[var(--muted-2)]" aria-hidden />
                    Aniversario el {dayMonth(guest.anniversary)}
                  </li>
                )}
              </ul>
              <p className="text-xs text-[var(--muted)]">
                Cliente desde {dateFmt.format(guest.createdAt)} · Comunicaciones:{" "}
                {hasMarketingConsent(guest) ? (
                  <span className="text-emerald-700">sí ({channels.join(", ")})</span>
                ) : (
                  "no"
                )}
                {guest.marketingConsentAt &&
                  ` · último cambio ${dateFmt.format(guest.marketingConsentAt)}${
                    guest.marketingConsentSource ? ` (${CONSENT_SOURCE_LABELS[guest.marketingConsentSource]})` : ""
                  }`}
              </p>
            </div>
          </div>

          {!anonymized && (
            <div className="flex flex-wrap gap-2 lg:max-w-sm lg:justify-end">
              <NewReservationButton prefill={{ guestId: guest.id, guestName: name }} timezone={tz} />
              {access.canManage && (
                <>
                  <GuestFormDialog
                    tags={manualTags.map((t) => ({ id: t.id, name: t.name, color: t.color }))}
                    triggerLabel="Editar"
                    triggerVariant="outline"
                    triggerSize="sm"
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
                      tagIds: tags.filter((t) => t.source === "MANUAL").map((t) => t.id),
                      preferredLanguage: guest.preferredLanguage,
                      birthday: isoDay(guest.birthday),
                      anniversary: isoDay(guest.anniversary),
                      isVip: guest.isVip,
                    }}
                  />
                  <DeleteGuestButton guestId={guest.id} guestName={name} redirectTo="/dashboard/guests" />
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {duplicateNames.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--indigo-soft)] bg-[var(--indigo-soft)]/50 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 text-[var(--indigo-deep)]" aria-hidden />
          <span className="text-[var(--ink)]">Posible duplicado:</span>
          {duplicates.map((d) => {
            const otherId = d.a === guest.id ? d.b : d.a;
            const other = duplicateNames.find((g) => g.id === otherId);
            if (!other) return null;
            return (
              <Link
                key={otherId}
                href={`/dashboard/guests/duplicates/compare?a=${guest.id}&b=${otherId}`}
                className="rounded-full border border-[var(--indigo)] bg-[var(--surface)] px-3 py-1 font-medium text-[var(--indigo-deep)] hover:bg-[var(--indigo-soft)]"
              >
                {`${other.firstName} ${other.lastName ?? ""}`.trim()} · {d.reasons.map((r) => DUPLICATE_REASON_LABELS[r]).join(", ")} → comparar
              </Link>
            );
          })}
        </div>
      )}

      {alerts.length > 0 && (
        <section aria-label="Avisos para sala" className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted-2)]">
            Avisos para sala
          </p>
          <GuestAlertChips alerts={alerts} />
        </section>
      )}

      {/* KPIs */}
      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <Kpi
          label="Visitas"
          value={stats.visits}
          hint={`${stats.reservations} ${stats.reservations === 1 ? "reserva" : "reservas"} en total`}
        />
        <Kpi
          label="No-shows"
          value={stats.noShows}
          tone={stats.noShows >= 2 ? "danger" : undefined}
          hint={stats.noShowRate != null ? `${stats.noShowRate}% de las reservas pasadas` : undefined}
        />
        <Kpi label="Cancelaciones" value={stats.cancellations} />
        <Kpi
          label="Comensales medios"
          value={stats.avgPartySize != null ? stats.avgPartySize.toLocaleString("es-ES") : "—"}
        />
        <Kpi
          label="Canal preferido"
          value={stats.preferredSource ? (SOURCE_LABELS[stats.preferredSource] ?? stats.preferredSource) : "—"}
        />
        <Kpi
          label="Gasto total"
          value={stats.totalSpendCents > 0 ? formatCents(stats.totalSpendCents) : "—"}
          hint={stats.totalSpendCents > 0 ? "Según el TPV" : "Sin datos de TPV"}
        />
        <Kpi
          label="Ticket medio"
          value={stats.avgTicketCents != null ? formatCents(stats.avgTicketCents) : "—"}
          hint={stats.avgTicketCents != null ? "Por visita" : undefined}
        />
        <Kpi label="Primera visita" value={stats.firstVisitAt ? dateFmt.format(stats.firstVisitAt) : "—"} />
        <Kpi label="Última visita" value={stats.lastVisitAt ? dateFmt.format(stats.lastVisitAt) : "—"} />
        <Kpi
          label="Próxima visita"
          value={stats.nextReservation ? dateTimeFmt.format(stats.nextReservation.dateTime) : "—"}
          hint={
            stats.nextReservation ? (
              <span className="inline-flex items-center gap-1">
                {stats.nextReservation.partySize} pax ·{" "}
                <StatusPill status={stats.nextReservation.status} />
              </span>
            ) : undefined
          }
          href={stats.nextReservation ? `/dashboard/reservations/${stats.nextReservation.id}` : undefined}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Actividad</CardTitle>
          </CardHeader>
          <CardContent>
            <GuestTimeline
              timezone={tz}
              nowIso={new Date().toISOString()}
              items={timeline.map((t) => ({
                id: t.id,
                kind: t.kind,
                at: t.at.toISOString(),
                title: t.title,
                detail: t.detail,
                href: t.href,
                tone: t.tone,
              }))}
            />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
              <CardTitle>Preferencias</CardTitle>
              {access.canManage && !anonymized && (
                <PreferencesDialog
                  guestId={guest.id}
                  initial={preferences}
                  zones={(venue?.zones ?? []).map((z) => z.name)}
                />
              )}
            </CardHeader>
            <CardContent>
              {!hasAnyPreference(preferences) && !guest.allergies ? (
                <p className="text-sm text-[var(--muted)]">
                  Sin preferencias registradas.
                  {usualZone && ` Suele sentarse en ${usualZone}.`}
                </p>
              ) : (
                <dl className="space-y-3">
                  <PrefRow
                    label="Alergias"
                    danger
                    values={[
                      ...preferences.allergens.map((a) => ALLERGENS[a]),
                      ...(guest.allergies ? [guest.allergies] : []),
                    ]}
                  />
                  <PrefRow label="Intolerancias" values={preferences.intolerances.map((i) => INTOLERANCES[i])} />
                  <PrefRow label="Dieta" values={preferences.diets.map((d) => DIETS[d])} />
                  <PrefRow label="Accesibilidad" values={preferences.accessibility.map((a) => ACCESSIBILITY[a])} />
                  <PrefRow label="Ocasiones" values={preferences.occasions.map((o) => OCCASIONS[o])} />
                  <PrefRow label="Trona" values={preferences.highChair ? ["Sí"] : []} />
                  <PrefRow
                    label="Mesa / zona"
                    values={[preferences.preferredZone, preferences.preferredTable].filter(Boolean) as string[]}
                  />
                  <PrefRow label="Sala" values={preferences.seatingNotes ? [preferences.seatingNotes] : []} />
                  <PrefRow label="Otras" values={preferences.otherNotes ? [preferences.otherNotes] : []} />
                  {usualZone && !preferences.preferredZone && (
                    <p className="text-xs text-[var(--muted)]">Suele sentarse en {usualZone}.</p>
                  )}
                </dl>
              )}
              {guest.notes && (
                <p className="mt-4 border-t border-[var(--line)] pt-3 text-sm text-[var(--muted)]">{guest.notes}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notas internas</CardTitle>
            </CardHeader>
            <CardContent>
              <GuestNotesPanel
                guestId={guest.id}
                canManage={access.canManage}
                disabled={anonymized}
                timezone={tz}
                notes={notes.map((n) => ({
                  id: n.id,
                  body: n.body,
                  pinned: n.pinned,
                  createdAt: n.createdAt.toISOString(),
                  authorName: n.author?.name ?? null,
                }))}
              />
            </CardContent>
          </Card>

          {tags.some((t) => t.source === "AUTO") && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--teal-deep)]" aria-hidden />
                  Por qué tiene estas etiquetas
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {tags
                    .filter((t) => t.source === "AUTO")
                    .map((t) => (
                      <li key={t.id}>
                        <TagChip tag={t} />
                        <span className="ml-2 text-[var(--muted)]">{t.reason}</span>
                      </li>
                    ))}
                </ul>
                <Link
                  href="/dashboard/guests/auto-tags"
                  className="mt-3 inline-block text-xs font-medium text-[var(--teal-deep)] hover:underline"
                >
                  Configurar reglas →
                </Link>
              </CardContent>
            </Card>
          )}

          {access.canManage && (
            <Card>
              <CardHeader>
                <CardTitle>Protección de datos</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-[var(--muted)]">
                  Atiende las solicitudes de acceso y de supresión (RGPD).
                </p>
                <GdprActions guestId={guest.id} guestName={name} anonymized={anonymized} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
