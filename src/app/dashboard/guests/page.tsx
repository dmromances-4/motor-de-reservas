import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Copy, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { getCrmAccess } from "@/lib/crm-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NoVenue } from "@/components/dashboard/no-venue";
import { GuestFormDialog } from "@/components/dashboard/guests/guest-form-dialog";
import { TagManager } from "@/components/dashboard/guests/tag-manager";
import { GuestImportDialog } from "@/components/dashboard/guests/guest-import-dialog";
import { GuestTable, type GuestRow, type SortHeader } from "@/components/dashboard/guests/guest-table";
import {
  countActiveFilters,
  DEFAULT_SORT_DIR,
  guestListQuery,
  INACTIVE_OPTIONS,
  PAGE_SIZES,
  parseGuestListParams,
  pickFilters,
  SORT_FIELDS,
  SORT_LABELS,
  totalPages,
  VISITED_WITHIN_OPTIONS,
  type GuestListParams,
  type SortField,
} from "@/domain/crm/guest-list";
import { hasMarketingConsent, CONSENT_SOURCE_LABELS } from "@/domain/crm/consent";
import { listGuests } from "@/domain/crm/guest-service";
import { syncVenueIfStale } from "@/domain/crm/crm-sync-service";
import { formatCents } from "@/domain/crm/guest-stats";
import { ALLERGENS } from "@/domain/crm/preferences";
import { isPlaceholderEmail } from "@/domain/communications/rules";

const selectCls =
  "block h-11 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm";

function sortHeaders(params: GuestListParams): Record<SortField, SortHeader> {
  const out = {} as Record<SortField, SortHeader>;
  for (const field of SORT_FIELDS) {
    const active = params.sort === field ? (params.dir ?? DEFAULT_SORT_DIR[field]) : null;
    const dir = active ? (active === "asc" ? "desc" : "asc") : DEFAULT_SORT_DIR[field];
    out[field] = {
      field,
      label: SORT_LABELS[field],
      active,
      align: field === "visits" || field === "noShows" || field === "spend" ? "right" : undefined,
      href: `/dashboard/guests${guestListQuery(params, { sort: field, dir, page: 1 })}`,
    };
  }
  return out;
}

export default async function GuestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const venueId = await getActiveVenueId();
  if (!venueId) return <NoVenue />;
  const access = await getCrmAccess(venueId);

  // Recalcula contadores y etiquetas automáticas en segundo plano si están viejos.
  after(async () => {
    try {
      await syncVenueIfStale(venueId);
    } catch (e) {
      console.error("[crm sync]", e);
    }
  });

  const params = parseGuestListParams(await searchParams);
  const [tags, segments, venue, { total, guests }] = await Promise.all([
    prisma.guestTag.findMany({
      where: { venueId },
      orderBy: [{ autoRule: { sort: "asc", nulls: "last" } }, { name: "asc" }],
      include: { _count: { select: { assignments: true } } },
    }),
    access.canManage
      ? prisma.guestSegment.findMany({ where: { venueId }, select: { id: true, name: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
    prisma.venue.findUnique({ where: { id: venueId }, select: { timezone: true } }),
    listGuests(venueId, params),
  ]);
  const tz = venue?.timezone ?? "Europe/Madrid";
  const dateFmt = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: tz });
  const manualTags = tags.filter((t) => !t.autoRule).map((t) => ({ id: t.id, name: t.name, color: t.color }));
  const autoTags = tags.filter((t) => t.autoRule);
  const pages = totalPages(total, params.pageSize);
  const filters = pickFilters(params);
  const activeCount = countActiveFilters(filters);
  const filterQuery = guestListQuery(filters);
  const tagName = new Map(tags.map((t) => [t.id, t.name]));

  // Chips de filtros activos (cada uno con enlace para quitarlo).
  const without = (o: Partial<GuestListParams>) => `/dashboard/guests${guestListQuery({ ...params, ...o, page: 1 })}`;
  const chips: { label: string; href: string }[] = [];
  if (params.q) chips.push({ label: `«${params.q}»`, href: without({ q: undefined }) });
  for (const id of params.tagIds ?? []) {
    chips.push({
      label: `Etiqueta: ${tagName.get(id) ?? "?"}`,
      href: without({ tagIds: params.tagIds!.filter((t) => t !== id) }),
    });
  }
  if (params.consent) {
    chips.push({ label: params.consent === "yes" ? "Con consentimiento" : "Sin consentimiento", href: without({ consent: undefined }) });
  }
  if (params.minVisits != null) chips.push({ label: `≥ ${params.minVisits} visitas`, href: without({ minVisits: undefined }) });
  if (params.maxVisits != null) chips.push({ label: `≤ ${params.maxVisits} visitas`, href: without({ maxVisits: undefined }) });
  if (params.visitedWithinDays) chips.push({ label: `Vino en ${params.visitedWithinDays} días`, href: without({ visitedWithinDays: undefined }) });
  if (params.inactiveDays) chips.push({ label: `Sin venir ${params.inactiveDays}+ días`, href: without({ inactiveDays: undefined }) });
  if (params.minNoShows) chips.push({ label: `≥ ${params.minNoShows} no-shows`, href: without({ minNoShows: undefined }) });
  if (params.allergy) {
    chips.push({
      label: params.allergy === "any" ? "Con alergias" : `Alergia: ${ALLERGENS[params.allergy as keyof typeof ALLERGENS]}`,
      href: without({ allergy: undefined }),
    });
  }
  if (params.vip) chips.push({ label: "VIP", href: without({ vip: undefined }) });
  if (params.ids?.length) chips.push({ label: `${params.ids.length} seleccionados`, href: without({ ids: undefined }) });

  const rows: GuestRow[] = guests.map((g) => ({
    id: g.id,
    firstName: g.firstName,
    lastName: g.lastName,
    phone: g.phone,
    email: g.email && !isPlaceholderEmail(g.email) ? g.email : null,
    company: g.company,
    vip: g.isVip || g.tags.some((t) => t.autoRule === "VIP"),
    consent: hasMarketingConsent(g),
    consentInfo: g.marketingConsentAt
      ? `${dateFmt.format(g.marketingConsentAt)}${g.marketingConsentSource ? ` · ${CONSENT_SOURCE_LABELS[g.marketingConsentSource]}` : ""}`
      : undefined,
    visits: g.visitCount,
    reservations: g.reservationCount,
    noShows: g.noShowCount,
    lastVisit: g.lastVisitAt ? dateFmt.format(g.lastVisitAt) : null,
    spend: g.lifetimeSpendCents > 0 ? formatCents(g.lifetimeSpendCents) : null,
    allergies: g.allergyLabels,
    tags: g.tags.map((t) => ({ id: t.id, name: t.name, color: t.color, auto: t.source === "AUTO", reason: t.reason })),
    anonymized: !!g.anonymizedAt,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--ink)]">Clientes</h2>
          <p className="text-[var(--muted)]">
            {total.toLocaleString("es-ES")} {total === 1 ? "cliente" : "clientes"}
            {activeCount ? " con los filtros actuales" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard/guests/auto-tags">
              <Sparkles className="h-4 w-4" aria-hidden /> Etiquetas automáticas
            </Link>
          </Button>
          {access.canManage && (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/dashboard/guests/duplicates">
                  <Copy className="h-4 w-4" aria-hidden /> Duplicados
                </Link>
              </Button>
              <TagManager
                tags={tags
                  .filter((t) => !t.autoRule)
                  .map((t) => ({ id: t.id, name: t.name, color: t.color, guestCount: t._count.assignments }))}
              />
              <Button asChild variant="outline" size="sm">
                <a href={`/dashboard/guests/export${filterQuery}`} download>
                  Descargar CSV
                </a>
              </Button>
              <GuestImportDialog />
              <GuestFormDialog tags={manualTags} triggerLabel="Añadir cliente" triggerSize="sm" />
            </>
          )}
        </div>
      </div>

      <form method="get" className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[14rem] flex-1">
            <label htmlFor="q" className="text-xs font-medium text-[var(--muted)]">
              Buscar
            </label>
            <Input id="q" name="q" type="search" defaultValue={params.q ?? ""} placeholder="Nombre, teléfono, email o empresa" />
          </div>
          <div className="w-44">
            <label htmlFor="consent" className="text-xs font-medium text-[var(--muted)]">
              Comunicaciones
            </label>
            <select id="consent" name="consent" defaultValue={params.consent === "yes" ? "1" : params.consent === "no" ? "0" : ""} className={selectCls}>
              <option value="">Todos</option>
              <option value="1">Con consentimiento</option>
              <option value="0">Sin consentimiento</option>
            </select>
          </div>
          <div className="w-44">
            <label htmlFor="allergy" className="text-xs font-medium text-[var(--muted)]">
              Alergias
            </label>
            <select id="allergy" name="allergy" defaultValue={params.allergy ?? ""} className={selectCls}>
              <option value="">Todos</option>
              <option value="any">Con alguna alergia</option>
              {Object.entries(ALLERGENS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <label className="flex h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="vip" value="1" defaultChecked={params.vip} />
            Solo VIP
          </label>
        </div>

        <details className="group" open={activeCount > 0 && !!(params.tagIds?.length || params.minVisits != null || params.maxVisits != null || params.visitedWithinDays || params.inactiveDays || params.minNoShows)}>
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-[var(--teal-deep)] hover:underline">
            <SlidersHorizontal className="h-4 w-4" aria-hidden /> Más filtros: etiquetas, visitas, no-shows
          </summary>
          <div className="mt-3 grid gap-4 border-t border-[var(--line)] pt-4 md:grid-cols-2 xl:grid-cols-4">
            <fieldset className="space-y-2 md:col-span-2">
              <legend className="text-xs font-medium text-[var(--muted)]">Etiquetas</legend>
              <div className="flex flex-wrap gap-2">
                {tags.map((t) => (
                  <label key={t.id} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line)] px-2.5 py-1 text-sm has-[:checked]:border-[var(--ink)] has-[:checked]:bg-[var(--bg-2)]">
                    <input type="checkbox" name="tag" value={t.id} defaultChecked={params.tagIds?.includes(t.id)} />
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />
                    {t.autoRule ? `✦ ${t.name}` : t.name}
                    <span className="text-xs text-[var(--muted-2)]">{t._count.assignments}</span>
                  </label>
                ))}
                {tags.length === 0 && <span className="text-sm text-[var(--muted)]">Aún no hay etiquetas.</span>}
              </div>
              <div className="flex gap-4 text-sm text-[var(--muted)]">
                <label className="flex items-center gap-1.5">
                  <input type="radio" name="tagmode" value="all" defaultChecked={params.tagMode !== "any"} /> Todas
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="radio" name="tagmode" value="any" defaultChecked={params.tagMode === "any"} /> Alguna
                </label>
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="minv" className="text-xs font-medium text-[var(--muted)]">
                  Visitas mín.
                </label>
                <Input id="minv" name="minv" type="number" min={0} defaultValue={params.minVisits ?? ""} />
              </div>
              <div>
                <label htmlFor="maxv" className="text-xs font-medium text-[var(--muted)]">
                  Visitas máx.
                </label>
                <Input id="maxv" name="maxv" type="number" min={0} defaultValue={params.maxVisits ?? ""} />
              </div>
              <div className="col-span-2">
                <label htmlFor="minns" className="text-xs font-medium text-[var(--muted)]">
                  No-shows
                </label>
                <select id="minns" name="minns" defaultValue={params.minNoShows ?? ""} className={selectCls}>
                  <option value="">Indiferente</option>
                  <option value="1">1 o más</option>
                  <option value="2">2 o más</option>
                  <option value="3">3 o más</option>
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <div>
                <label htmlFor="visited" className="text-xs font-medium text-[var(--muted)]">
                  Última visita
                </label>
                <select id="visited" name="visited" defaultValue={params.visitedWithinDays ?? ""} className={selectCls}>
                  <option value="">Cuando sea</option>
                  {VISITED_WITHIN_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      En los últimos {d} días
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="inactive" className="text-xs font-medium text-[var(--muted)]">
                  Sin venir desde hace
                </label>
                <select id="inactive" name="inactive" defaultValue={params.inactiveDays ?? ""} className={selectCls}>
                  <option value="">Indiferente</option>
                  {INACTIVE_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      Más de {d} días
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </details>

        {params.sort && <input type="hidden" name="sort" value={params.sort} />}
        {params.sort && params.dir && params.dir !== DEFAULT_SORT_DIR[params.sort] && (
          <input type="hidden" name="dir" value={params.dir} />
        )}
        {params.pageSize !== 20 && <input type="hidden" name="size" value={params.pageSize} />}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm">
            Aplicar filtros
          </Button>
          {chips.map((c) => (
            <Link
              key={c.label + c.href}
              href={c.href}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-2)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--line)]"
              aria-label={`Quitar filtro ${c.label}`}
            >
              {c.label} <X className="h-3 w-3" aria-hidden />
            </Link>
          ))}
          {activeCount > 0 && (
            <Link href="/dashboard/guests" className="text-xs font-medium text-[var(--muted)] hover:underline">
              Limpiar todo
            </Link>
          )}
        </div>
      </form>

      {autoTags.length > 0 && activeCount === 0 && (
        <nav aria-label="Vistas rápidas" className="flex flex-wrap gap-2">
          {autoTags.map((t) => (
            <Link
              key={t.id}
              href={`/dashboard/guests${guestListQuery({ tagIds: [t.id] })}`}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm hover:border-[var(--line-strong)]"
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />
              {t.name}
              <span className="font-semibold tabular-nums">{t._count.assignments}</span>
            </Link>
          ))}
        </nav>
      )}

      <GuestTable
        rows={rows}
        total={total}
        filters={filters}
        filterQuery={filterQuery}
        canManage={access.canManage}
        manualTags={manualTags}
        segments={segments}
        sortHeaders={sortHeaders(params)}
        emptyMessage={
          activeCount ? (
            <>
              Ningún cliente coincide con los filtros.{" "}
              <Link href="/dashboard/guests" className="font-medium text-[var(--teal-deep)] hover:underline">
                Quitar filtros
              </Link>
            </>
          ) : (
            "Aún no hay clientes. Se crean solos con cada reserva, o puedes importarlos desde un CSV."
          )
        }
      />

      <nav className="flex flex-wrap items-center justify-between gap-3 text-sm" aria-label="Paginación">
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[var(--muted)]">Mostrar</span>
          {PAGE_SIZES.map((size) => (
            <Link
              key={size}
              href={`/dashboard/guests${guestListQuery(params, { pageSize: size, page: 1 })}`}
              aria-current={size === params.pageSize ? "true" : undefined}
              className={`rounded-lg px-2 py-1 ${size === params.pageSize ? "bg-[var(--teal-soft)] font-semibold" : "hover:bg-[var(--bg-2)]"}`}
            >
              {size}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {params.page > 1 ? (
            <Link href={`/dashboard/guests${guestListQuery(params, { page: params.page - 1 })}`} className="rounded-lg px-3 py-1 hover:bg-[var(--bg-2)]">
              ← Anterior
            </Link>
          ) : (
            <span className="px-3 py-1 text-[var(--muted-2)]">← Anterior</span>
          )}
          <span className="text-[var(--muted)]">
            Página {Math.min(params.page, pages)} de {pages}
          </span>
          {params.page < pages ? (
            <Link href={`/dashboard/guests${guestListQuery(params, { page: params.page + 1 })}`} className="rounded-lg px-3 py-1 hover:bg-[var(--bg-2)]">
              Siguiente →
            </Link>
          ) : (
            <span className="px-3 py-1 text-[var(--muted-2)]">Siguiente →</span>
          )}
        </div>
      </nav>
    </div>
  );
}
