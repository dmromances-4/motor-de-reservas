import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NoVenue } from "@/components/dashboard/no-venue";
import { GuestFormDialog } from "@/components/dashboard/guests/guest-form-dialog";
import { DeleteGuestButton } from "@/components/dashboard/guests/delete-guest-button";
import { TagManager } from "@/components/dashboard/guests/tag-manager";
import { GuestImportDialog } from "@/components/dashboard/guests/guest-import-dialog";
import { TagChip } from "@/components/dashboard/guests/modal";
import {
  DEFAULT_PAGE_SIZE,
  guestListQuery,
  PAGE_SIZES,
  parseGuestListParams,
  totalPages,
} from "@/domain/crm/guest-list";
import { hasMarketingConsent, CONSENT_SOURCE_LABELS } from "@/domain/crm/consent";
import { listGuests } from "@/domain/crm/guest-service";

export default async function GuestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const venueId = await getActiveVenueId();
  if (!venueId) {
    return <NoVenue />;
  }

  const params = parseGuestListParams(await searchParams);
  const [tags, { total, guests }] = await Promise.all([
    prisma.guestTag.findMany({
      where: { venueId },
      orderBy: { name: "asc" },
      include: { _count: { select: { assignments: true } } },
    }),
    listGuests(venueId, params),
  ]);
  const tagOptions = tags.map((t) => ({ id: t.id, name: t.name, color: t.color }));
  const pages = totalPages(total, params.pageSize);
  const filtersActive = !!(params.q || params.tagId || params.consentOnly);
  const exportQuery = guestListQuery({
    q: params.q,
    tagId: params.tagId,
    consentOnly: params.consentOnly,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Clientes</h2>
          <p className="text-zinc-500">
            {total} {total === 1 ? "cliente" : "clientes"}
            {filtersActive ? " con los filtros actuales" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <TagManager
            tags={tags.map((t) => ({
              id: t.id,
              name: t.name,
              color: t.color,
              guestCount: t._count.assignments,
            }))}
          />
          <Button asChild variant="outline">
            <a href={`/dashboard/guests/export${exportQuery}`} download>
              Descargar CSV
            </a>
          </Button>
          <GuestImportDialog />
          <GuestFormDialog tags={tagOptions} triggerLabel="Añadir cliente" />
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <div className="min-w-[14rem] flex-1">
              <label htmlFor="q" className="text-xs text-zinc-500">
                Buscar
              </label>
              <Input
                id="q"
                name="q"
                defaultValue={params.q ?? ""}
                placeholder="Nombre, teléfono, email o empresa"
              />
            </div>
            <div>
              <label htmlFor="tag" className="text-xs text-zinc-500">
                Etiqueta
              </label>
              <select
                id="tag"
                name="tag"
                defaultValue={params.tagId ?? ""}
                className="block h-11 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="">Todas</option>
                {tagOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="consent"
                value="1"
                defaultChecked={params.consentOnly}
              />
              Solo con consentimiento
            </label>
            {params.pageSize !== DEFAULT_PAGE_SIZE && (
              <input type="hidden" name="size" value={params.pageSize} />
            )}
            <Button type="submit">Filtrar</Button>
            {filtersActive && (
              <Button asChild variant="ghost">
                <Link href="/dashboard/guests">Limpiar</Link>
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          {guests.length === 0 ? (
            <p className="p-6 text-sm text-zinc-500">
              {filtersActive
                ? "Ningún cliente coincide con los filtros."
                : "Aún no hay clientes."}
            </p>
          ) : (
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-[var(--line)] text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Apellidos</th>
                  <th className="px-4 py-3">Teléfono</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Comunicaciones</th>
                  <th className="px-4 py-3 text-right">Reservas</th>
                  <th className="px-4 py-3 text-right">No shows</th>
                  <th className="px-4 py-3">Etiquetas</th>
                  <th className="px-4 py-3">Notas</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {guests.map((g) => {
                  const consent = hasMarketingConsent(g);
                  const name = `${g.firstName} ${g.lastName ?? ""}`.trim();
                  const consentInfo = g.marketingConsentAt
                    ? `${g.marketingConsentAt.toLocaleDateString("es-ES")}${
                        g.marketingConsentSource
                          ? ` · ${CONSENT_SOURCE_LABELS[g.marketingConsentSource]}`
                          : ""
                      }`
                    : undefined;
                  return (
                    <tr key={g.id} className="align-top">
                      <td className="px-4 py-3 font-medium">
                        <Link href={`/dashboard/guests/${g.id}`} className="hover:underline">
                          {g.firstName}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{g.lastName}</td>
                      <td className="whitespace-nowrap px-4 py-3">{g.phone}</td>
                      <td className="px-4 py-3">{g.email}</td>
                      <td className="px-4 py-3">{g.company}</td>
                      <td className="px-4 py-3">
                        <span
                          className={consent ? "text-emerald-700" : "text-zinc-400"}
                          title={consentInfo}
                        >
                          {consent ? "Sí" : "No"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">{g.reservationCount}</td>
                      <td
                        className={`px-4 py-3 text-right ${
                          g.noShowCount > 0 ? "font-semibold text-red-600" : ""
                        }`}
                      >
                        {g.noShowCount}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {g.tags.map((t) => (
                            <TagChip key={t.id} tag={t} />
                          ))}
                        </div>
                      </td>
                      <td
                        className="max-w-[16rem] truncate px-4 py-3 text-zinc-600"
                        title={g.notes ?? undefined}
                      >
                        {g.notes}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right">
                        <GuestFormDialog
                          tags={tagOptions}
                          triggerLabel="Editar"
                          triggerVariant="ghost"
                          triggerSize="sm"
                          guest={{
                            id: g.id,
                            firstName: g.firstName,
                            lastName: g.lastName,
                            email: g.email,
                            phone: g.phone,
                            company: g.company,
                            notes: g.notes,
                            allergies: g.allergies,
                            marketingEmail: g.marketingEmail,
                            marketingSms: g.marketingSms,
                            marketingWhatsapp: g.marketingWhatsapp,
                            tagIds: g.tags.map((t) => t.id),
                          }}
                        />
                        <DeleteGuestButton guestId={g.id} guestName={name} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <nav
        className="flex flex-wrap items-center justify-between gap-3 text-sm"
        aria-label="Paginación"
      >
        <div className="flex items-center gap-2">
          <span className="text-zinc-500">Mostrar</span>
          {PAGE_SIZES.map((size) => (
            <Link
              key={size}
              href={`/dashboard/guests${guestListQuery(params, { pageSize: size, page: 1 })}`}
              className={`rounded-lg px-2 py-1 ${
                size === params.pageSize
                  ? "bg-[var(--teal-soft)] font-semibold"
                  : "hover:bg-[var(--bg-2)]"
              }`}
            >
              {size}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {params.page > 1 ? (
            <Link
              href={`/dashboard/guests${guestListQuery(params, { page: params.page - 1 })}`}
              className="rounded-lg px-3 py-1 hover:bg-[var(--bg-2)]"
            >
              ← Anterior
            </Link>
          ) : (
            <span className="px-3 py-1 text-zinc-300">← Anterior</span>
          )}
          <span className="text-zinc-500">
            Página {Math.min(params.page, pages)} de {pages}
          </span>
          {params.page < pages ? (
            <Link
              href={`/dashboard/guests${guestListQuery(params, { page: params.page + 1 })}`}
              className="rounded-lg px-3 py-1 hover:bg-[var(--bg-2)]"
            >
              Siguiente →
            </Link>
          ) : (
            <span className="px-3 py-1 text-zinc-300">Siguiente →</span>
          )}
        </div>
      </nav>
    </div>
  );
}
