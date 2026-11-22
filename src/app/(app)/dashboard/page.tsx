import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Clock,
  Crown,
  Info,
  ShieldAlert,
  Users,
  UsersRound,
  Utensils,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { getActiveVenueId, statusBadgeVariant } from "@/lib/venue-context";
import { getViewer } from "@/lib/dashboard-access";
import { canAccessSection } from "@/domain/dashboard/navigation";
import { loadTodayOverview } from "@/domain/analytics/today-service";
import type { AlertKind, AlertSeverity, ServiceWindow } from "@/domain/analytics/today";
import { sourceLabel } from "@/domain/analytics/dimensions";
import { STATUS_LABELS } from "@/domain/reservations/status";
import { formatTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { GettingStarted } from "@/components/onboarding/getting-started";
import { QuickActions } from "@/components/dashboard/overview/quick-actions";

export const metadata = { title: "Resumen" };

const STATE_LABEL: Record<ServiceWindow["state"], string> = {
  current: "En curso",
  upcoming: "Próximo",
  done: "Terminado",
  closed: "Cerrado hoy",
};

const SEVERITY: Record<AlertSeverity, { label: string; cls: string; icon: typeof Info }> = {
  critical: { label: "Urgente", cls: "border-red-200 bg-red-50 text-red-900", icon: AlertOctagon },
  warning: { label: "Atención", cls: "border-amber-200 bg-amber-50 text-amber-950", icon: AlertTriangle },
  info: { label: "Aviso", cls: "border-[var(--line)] bg-[var(--bg-2)] text-[var(--text)]", icon: Info },
};
const KIND_ICON: Partial<Record<AlertKind, typeof Info>> = { allergy: ShieldAlert, vip: Crown };

function Card({ title, action, children, className = "" }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`shadow-soft min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 ${className}`}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, hint, icon: Icon }: { label: string; value: string | number; hint: string; icon: typeof Info }) {
  return (
    <article className="shadow-soft min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-4">
      <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[var(--muted-2)]">
        <Icon className="h-3.5 w-3.5" aria-hidden /> {label}
      </p>
      <p className="font-display mt-2 text-3xl font-semibold leading-none text-[var(--ink)]">{value}</p>
      <p className="mt-2 text-xs text-[var(--muted)]">{hint}</p>
    </article>
  );
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const venueId = await getActiveVenueId();
  // Sin local (alta nueva, con Google o con contraseña): arranca el asistente.
  if (!venueId) redirect("/onboarding");

  const now = new Date();
  const [data, viewer] = await Promise.all([loadTodayOverview(venueId, now), getViewer(venueId)]);
  const { summary, venue } = data;
  const tz = venue.timezone;
  const canAnalytics = canAccessSection("analytics", viewer);
  const dateLabel = new Intl.DateTimeFormat("es-ES", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(now);
  const current = summary.services.find((s) => s.id === summary.currentServiceId) ?? null;
  const next = summary.services.find((s) => s.id === summary.nextServiceId) ?? null;
  const arrivalsPax = summary.arrivalsNextHour.reduce((s, r) => s + r.partySize, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[var(--teal-deep)]">Resumen de hoy</p>
          <h2 className="font-display mt-1 text-2xl font-semibold leading-tight text-[var(--ink)] first-letter:uppercase sm:text-3xl">
            {dateLabel}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {current
              ? `${current.name} en curso`
              : next
                ? `Próximo servicio: ${next.name}${next.start ? ` a las ${formatTime(next.start, tz)}` : ""}`
                : "No quedan servicios hoy"}
            {current && next ? ` · después, ${next.name}${next.start ? ` a las ${formatTime(next.start, tz)}` : ""}` : ""}
          </p>
        </div>
        <QuickActions timezone={tz} />
      </header>

      <GettingStarted venueId={venueId} />

      {/* Turnos de hoy */}
      <section aria-label="Servicios de hoy" className="grid gap-4 md:grid-cols-2">
        {summary.services.length === 0 && (
          <p className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 text-sm text-[var(--muted)] md:col-span-2">
            Hoy no hay servicios abiertos.{" "}
            <Link href="/dashboard/settings/schedules" className="font-medium text-[var(--teal-deep)] underline">
              Revisar horarios
            </Link>
          </p>
        )}
        {summary.services.map((s) => {
          const reserved = s.occupancy?.reservedPax ?? 0;
          const cap = s.occupancy?.capacity ?? summary.capacity;
          const pct = cap > 0 ? Math.round((reserved / cap) * 100) : 0;
          const over = cap > 0 && reserved > cap;
          return (
            <article
              key={s.id}
              className="shadow-soft min-w-0 rounded-2xl border bg-[var(--surface)] p-4 sm:p-5"
              style={{ borderColor: s.state === "current" ? "var(--teal)" : "var(--line)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{s.name}</h3>
                <Badge variant={s.state === "current" ? "default" : s.state === "upcoming" ? "secondary" : "warning"}>
                  {STATE_LABEL[s.state]}
                </Badge>
              </div>
              <p className="mt-0.5 text-sm text-[var(--muted)]">
                {s.openTime && s.closeTime ? `${s.openTime} – ${s.closeTime}` : "Sin horario hoy"}
                {s.peakCovers > 0 && s.peakAt ? ` · pico de ${s.peakCovers} a las ${formatTime(s.peakAt, tz)}` : ""}
              </p>
              <p className="mt-3 flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-semibold text-[var(--ink)]">{reserved}</span>
                <span className="text-sm text-[var(--muted)]">
                  / {cap} cubiertos reservados · {s.occupancy?.reservationCount ?? 0} reservas
                </span>
              </p>
              <div
                className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-2)]"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(pct, 100)}
                aria-label={`Ocupación de ${s.name}: ${pct} %`}
              >
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: over ? "#dc2626" : "var(--teal)" }}
                />
              </div>
              <p className="mt-1.5 text-xs text-[var(--muted)]">
                {pct} % del aforo{over ? " — por encima del aforo" : ""}
                {s.occupancy && s.occupancy.inHousePax > 0 ? ` · ${s.occupancy.inHousePax} en sala` : ""}
              </p>
            </article>
          );
        })}
      </section>

      <section aria-label="Ahora mismo" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          icon={Clock}
          label="Próxima hora"
          value={summary.arrivalsNextHour.length}
          hint={`${arrivalsPax} comensales por llegar`}
        />
        <Stat
          icon={Utensils}
          label="Sentados ahora"
          value={summary.inHouse.covers}
          hint={`${summary.inHouse.reservations} reservas · ${summary.inHouse.tables} mesas`}
        />
        <Stat
          icon={Users}
          label="Quedan hoy"
          value={summary.remainingToday.covers}
          hint={`${summary.remainingToday.reservations} reservas por llegar`}
        />
        <Stat
          icon={UsersRound}
          label="Grupos por validar"
          value={data.pendingGroups.count}
          hint={data.pendingGroups.count ? "Solicitudes de grupo pendientes" : "Nada pendiente"}
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card title="Alertas" className="lg:col-span-3">
          {summary.alerts.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">Todo en orden para hoy.</p>
          ) : (
            <ul className="space-y-2">
              {summary.alerts.map((a, i) => {
                const sev = SEVERITY[a.severity];
                const Icon = KIND_ICON[a.kind] ?? sev.icon;
                const first = a.reservationIds[0];
                return (
                  <li key={`${a.kind}-${i}`} className={`flex gap-3 rounded-xl border px-3 py-2.5 ${sev.cls}`}>
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        <span className="sr-only">{sev.label}: </span>
                        {a.title}
                      </p>
                      <p className="break-words text-xs opacity-90">{a.detail}</p>
                    </div>
                    <span className="hidden shrink-0 self-start text-[0.65rem] font-semibold uppercase tracking-wider opacity-80 sm:inline" aria-hidden>
                      {sev.label}
                    </span>
                    {a.reservationIds.length === 1 && first && (
                      <Link href={`/dashboard/reservations/${first}`} className="shrink-0 self-center text-xs font-semibold underline">
                        Ver
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title="Llegan en la próxima hora"
          className="lg:col-span-2"
          action={
            <Link href="/dashboard/host" className="text-xs font-semibold text-[var(--teal-deep)] hover:underline">
              Host
            </Link>
          }
        >
          {summary.lateNow.length > 0 && (
            <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950">
              <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-hidden />
              {summary.lateNow.length === 1 ? "1 reserva llega tarde" : `${summary.lateNow.length} reservas llegan tarde`}:{" "}
              {summary.lateNow.map((r) => r.guestName).join(", ")}
            </p>
          )}
          {summary.arrivalsNextHour.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">Nadie en la próxima hora.</p>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {summary.arrivalsNextHour.map((r) => (
                <li key={r.id}>
                  <Link href={`/dashboard/reservations/${r.id}`} className="flex items-center gap-3 py-2 hover:bg-[var(--bg-2)]">
                    <span className="font-display w-12 shrink-0 text-sm font-semibold text-[var(--ink)]">{formatTime(r.dateTime, tz)}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-[var(--text)]">
                      {r.guestName}
                      {r.isVip && <Crown className="ml-1 inline h-3.5 w-3.5 text-violet-600" aria-label="VIP" />}
                    </span>
                    <span className="shrink-0 text-xs text-[var(--muted)]">
                      {r.partySize} pax{r.tableNames.length ? ` · ${r.tableNames.join("+")}` : " · sin mesa"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="Grupos por validar"
          action={
            <Link href="/dashboard/reservations?view=upcoming" className="text-xs font-semibold text-[var(--teal-deep)] hover:underline">
              Próximas
            </Link>
          }
        >
          {data.pendingGroups.items.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No hay solicitudes de grupo pendientes.</p>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {data.pendingGroups.items.map((g) => (
                <li key={g.id}>
                  <Link href={`/dashboard/reservations/${g.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 hover:bg-[var(--bg-2)]">
                    <span className="min-w-0 truncate text-sm font-medium text-[var(--ink)]">{g.guestName}</span>
                    <span className="text-xs text-[var(--muted)]">
                      {g.partySize} pax ·{" "}
                      {new Intl.DateTimeFormat("es-ES", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(g.dateTime)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Últimas reservas entrantes"
          action={
            <Link href="/dashboard/reservations" className="flex items-center gap-1 text-xs font-semibold text-[var(--teal-deep)] hover:underline">
              Todas <ArrowRight className="h-3 w-3" aria-hidden />
            </Link>
          }
        >
          {data.recent.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">Aún no ha entrado ninguna reserva.</p>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {data.recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/dashboard/reservations/${r.id}`} className="flex items-center gap-3 py-2 hover:bg-[var(--bg-2)]">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-[var(--ink)]">
                        {r.guestName} <span className="font-normal text-[var(--muted)]">· {r.partySize} pax</span>
                      </span>
                      <span className="block truncate text-xs text-[var(--muted)]">
                        {sourceLabel(r.source)} · para el{" "}
                        {new Intl.DateTimeFormat("es-ES", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(r.dateTime)}
                      </span>
                    </span>
                    <Badge variant={statusBadgeVariant(r.status)} className="shrink-0">
                      {STATUS_LABELS[r.status as keyof typeof STATUS_LABELS] ?? r.status}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {canAnalytics && (
        <Link
          href="/dashboard/analytics"
          className="shadow-soft flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-4 hover:border-[var(--teal)]"
        >
          <span className="flex items-center gap-3">
            <BarChart3 className="h-5 w-5 text-[var(--teal-deep)]" aria-hidden />
            <span>
              <span className="block font-semibold text-[var(--ink)]">Analítica</span>
              <span className="block text-sm text-[var(--muted)]">Ocupación, canales, no-shows y antelación con comparación</span>
            </span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden />
        </Link>
      )}
    </div>
  );
}
