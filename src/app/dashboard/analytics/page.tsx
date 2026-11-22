import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, Download, Minus } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { requireDashboardSection } from "@/lib/dashboard-access";
import { loadAnalyticsReport } from "@/domain/analytics/analytics-service";
import { CHANNEL_GROUPS, CHANNEL_GROUP_LABELS } from "@/domain/analytics/dimensions";
import { formatDelta, formatKpiValue } from "@/domain/analytics/format";
import { KPI_META, type KpiKey } from "@/domain/analytics/metrics";
import {
  formatRangeLabel,
  formatShortDate,
  parseAnalyticsRange,
  PRESET_LABELS,
  RANGE_PRESETS,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  type AnalyticsRange,
} from "@/domain/analytics/range";
import { NoVenue } from "@/components/dashboard/no-venue";
import { Button } from "@/components/ui/button";
import { BarChart, DataTable, Heatmap, HBarList, Legend, LineChart, ShareBar } from "@/components/dashboard/analytics/charts";

export const metadata = { title: "Analítica" };

type Props = { searchParams: Promise<{ range?: string; from?: string; to?: string }> };

const GROUP_COLORS = { online: "var(--viz-s1)", phone: "var(--viz-s2)", walkIn: "var(--viz-s3)" } as const;
const pct = (v: number) => `${Math.round(v * 100)} %`;

function rangeQuery(r: AnalyticsRange) {
  return r.preset === "custom" ? `range=custom&from=${r.from}&to=${r.to}` : `range=${r.preset}`;
}

function Panel({ title, subtitle, children, className = "" }: { title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`viz shadow-soft min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 ${className}`}>
      <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{title}</h3>
      {subtitle && <p className="mb-3 text-xs text-[var(--muted)]">{subtitle}</p>}
      {children}
    </section>
  );
}

const KPI_ORDER: KpiKey[] = [
  "reservations",
  "covers",
  "occupancyRate",
  "noShowRate",
  "cancellationRate",
  "avgLeadHours",
  "avgPartySize",
  "newGuestShare",
  "depositsCents",
];

export default async function AnalyticsPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const venueId = await getActiveVenueId();
  if (!venueId) return <NoVenue />;
  await requireDashboardSection("analytics", venueId);

  const venue = await prisma.venue.findUnique({ where: { id: venueId }, select: { name: true, timezone: true } });
  if (!venue) return <NoVenue />;
  const range = parseAnalyticsRange(await searchParams, new Date(), venue.timezone);
  const report = await loadAnalyticsReport(venueId, venue.timezone, range);
  const showDeposits = report.current.depositsCents > 0 || report.previous.depositsCents > 0;
  const kpis = KPI_ORDER.filter((k) => k !== "depositsCents" || showDeposits);

  const linePoints = report.daily.map((d, i) => ({
    label: formatShortDate(d.date),
    value: d.covers,
    previous: report.previousDaily[i]?.covers,
    previousLabel: report.previousDaily[i] ? formatShortDate(report.previousDaily[i].date) : undefined,
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold text-[var(--ink)] sm:text-3xl">Analítica</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {formatRangeLabel(range)} · comparado con {formatRangeLabel(range.previous)}
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={`/dashboard/analytics/export?${rangeQuery(range)}`} download>
            <Download className="h-4 w-4" aria-hidden /> Exportar CSV
          </a>
        </Button>
      </header>

      {/* Selector de rango: funciona sin JavaScript (enlaces y GET). */}
      <section aria-label="Periodo" className="flex flex-wrap items-end gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3">
        <nav aria-label="Periodos rápidos" className="flex flex-wrap gap-1.5">
          {RANGE_PRESETS.filter((p) => p !== "custom").map((p) => (
            <Link
              key={p}
              href={`/dashboard/analytics?range=${p}`}
              aria-current={range.preset === p ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                range.preset === p ? "bg-[var(--ink)] text-white" : "border border-[var(--line-strong)] text-[var(--text)] hover:bg-[var(--bg-2)]"
              }`}
            >
              {PRESET_LABELS[p]}
            </Link>
          ))}
        </nav>
        <form method="get" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="range" value="custom" />
          <label className="text-xs text-[var(--muted)]">
            Desde
            <input type="date" name="from" defaultValue={range.from} required className="mt-0.5 block h-9 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2 text-sm text-[var(--ink)]" />
          </label>
          <label className="text-xs text-[var(--muted)]">
            Hasta
            <input type="date" name="to" defaultValue={range.to} required className="mt-0.5 block h-9 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2 text-sm text-[var(--ink)]" />
          </label>
          <Button type="submit" size="sm" variant={range.preset === "custom" ? "default" : "outline"}>
            Aplicar
          </Button>
        </form>
      </section>

      {!report.hasData && (
        <p className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 text-sm text-[var(--muted)]">
          No hay reservas en este periodo. Prueba con un rango más amplio.
        </p>
      )}

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
        {kpis.map((key) => {
          const k = report.kpis[key];
          const delta = formatDelta(k);
          const Icon = k.trend === "up" ? ArrowUpRight : k.trend === "down" ? ArrowDownRight : Minus;
          const tone =
            k.sentiment === "good" ? "var(--viz-good)" : k.sentiment === "bad" ? "var(--viz-bad)" : "var(--muted)";
          const sentimentText = k.sentiment === "good" ? "mejor" : k.sentiment === "bad" ? "peor" : null;
          return (
            <article key={key} className="viz shadow-soft min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-4">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-[var(--muted-2)]">{KPI_META[key].label}</p>
              <p className="font-display mt-2 text-2xl font-semibold leading-none text-[var(--ink)] sm:text-3xl">{formatKpiValue(key, k.value)}</p>
              <p className="mt-2 flex flex-wrap items-center gap-1 text-xs" style={{ color: tone }}>
                {delta ? (
                  <>
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                    <span className="font-semibold">{delta}</span>
                    {sentimentText && <span className="sr-only">({sentimentText})</span>}
                  </>
                ) : (
                  <span>sin comparación</span>
                )}
              </p>
              <p className="mt-0.5 text-[0.7rem] text-[var(--muted)]">antes: {formatKpiValue(key, k.previous)}</p>
            </article>
          );
        })}
      </section>

      <Panel title="Cubiertos por día" subtitle="Comensales que vinieron o vienen (sin canceladas ni no-shows)">
        <Legend
          items={[
            { label: formatRangeLabel(range), color: "var(--viz-s1)" },
            { label: `Periodo anterior (${formatRangeLabel(range.previous)})`, color: "var(--viz-prev)", dashed: true },
          ]}
        />
        <div className="mt-2">
          <LineChart points={linePoints} unit="cubiertos" ariaLabel={`Cubiertos por día del ${formatRangeLabel(range)}`} />
        </div>
        <DataTable
          caption="Cubiertos y reservas por día"
          columns={["Fecha", "Cubiertos", "Reservas", "No-shows", "Canceladas", "Cubiertos antes"]}
          rows={report.daily.map((d, i) => [d.date, d.covers, d.reservations, d.noShows, d.cancellations, report.previousDaily[i]?.covers ?? "—"])}
        />
      </Panel>

      <Panel
        title="Ocupación por franja"
        subtitle={`Media de comensales en sala por hora sobre un aforo de ${report.seats} plazas; cada día de la semana se promedia sobre los días del periodo`}
      >
        <Heatmap
          days={report.heatmap.days.map((d) => WEEKDAY_SHORT[d])}
          hours={report.heatmap.hours}
          max={report.heatmap.max}
          cells={report.heatmap.cells.map((c) => ({
            day: WEEKDAY_SHORT[c.dayOfWeek],
            hour: c.hour,
            occupancy: c.occupancy,
            avgCovers: c.avgCovers,
          }))}
        />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Canales" subtitle="Reservas no canceladas por origen">
          <ShareBar
            parts={CHANNEL_GROUPS.map((g) => ({
              label: CHANNEL_GROUP_LABELS[g],
              share: report.current.channelShare[g],
              count: report.current.channelCounts[g],
              color: GROUP_COLORS[g],
            }))}
          />
          <div className="mt-4">
            {report.channels.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">Sin reservas.</p>
            ) : (
              <HBarList
                items={report.channels.map((c) => ({
                  label: c.label,
                  tag: CHANNEL_GROUP_LABELS[c.group],
                  value: c.reservations,
                  display: `${c.reservations} · ${pct(c.share)}`,
                  color: GROUP_COLORS[c.group],
                }))}
              />
            )}
          </div>
          <DataTable
            caption="Reservas por canal"
            columns={["Canal", "Grupo", "Reservas", "Cubiertos", "%"]}
            rows={report.channels.map((c) => [c.label, CHANNEL_GROUP_LABELS[c.group], c.reservations, c.covers, pct(c.share)])}
          />
        </Panel>

        <Panel title="Nuevos vs recurrentes" subtitle="Reservas de clientes que vienen por primera vez (sin walk-ins)">
          <ShareBar
            parts={[
              { label: "Nuevos", share: report.current.newGuestShare ?? 0, count: report.current.newGuests, color: "var(--viz-s1)" },
              {
                label: "Recurrentes",
                share: report.current.newGuestShare === null ? 0 : 1 - report.current.newGuestShare,
                count: report.current.returningGuests,
                color: "var(--viz-s2)",
              },
            ]}
          />
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-[var(--muted)]">Canceladas</dt>
              <dd className="font-semibold text-[var(--ink)]">{report.current.cancellations}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--muted)]">No-shows</dt>
              <dd className="font-semibold text-[var(--ink)]">{report.current.noShows}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title="No-shows por día de la semana" subtitle="% de reservas resueltas que no se presentaron (sin walk-ins)">
          <BarChart
            ariaLabel="Tasa de no-show por día de la semana"
            color="var(--viz-s2)"
            bars={report.noShowWeekday.map((w) => ({
              label: WEEKDAY_SHORT[w.dayOfWeek],
              shortLabel: "DLMXJVS"[w.dayOfWeek],
              value: w.rate ?? 0,
              display: w.rate === null ? "—" : pct(w.rate),
              detail: `${w.noShows} de ${w.resolved} reservas (${WEEKDAY_LONG[w.dayOfWeek]})`,
            }))}
          />
          <DataTable
            caption="No-shows por día"
            columns={["Día", "No-shows", "Resueltas", "Tasa"]}
            rows={report.noShowWeekday.map((w) => [WEEKDAY_LONG[w.dayOfWeek], w.noShows, w.resolved, w.rate === null ? "—" : pct(w.rate)])}
          />
        </Panel>

        <Panel title="Antelación de reserva" subtitle="Tiempo entre que se hace la reserva y la visita (sin walk-ins)">
          <BarChart
            ariaLabel="Distribución de la antelación de las reservas"
            bars={report.leadTime.map((l) => ({
              label: l.label,
              shortLabel: l.short,
              value: l.share,
              display: pct(l.share),
              detail: `${l.reservations} reservas`,
            }))}
          />
          <DataTable
            caption="Antelación"
            columns={["Tramo", "Reservas", "%"]}
            rows={report.leadTime.map((l) => [l.label, l.reservations, pct(l.share)])}
          />
        </Panel>
      </div>
    </div>
  );
}
