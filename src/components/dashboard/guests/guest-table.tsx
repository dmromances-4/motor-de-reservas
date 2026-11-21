"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpDown, Crown, Download, ShieldAlert, Tag, UsersRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addToSegmentAction, bulkTagAction } from "@/app/actions/guest-crm";
import type { GuestListFilters, SortDir, SortField } from "@/domain/crm/guest-list";
import { GuestAvatar } from "./guest-avatar";
import { Modal, TagChip, type TagOption } from "./modal";
import { cn } from "@/lib/utils";

export type GuestRow = {
  id: string;
  firstName: string;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  company: string | null;
  vip: boolean;
  consent: boolean;
  consentInfo?: string;
  visits: number;
  reservations: number;
  noShows: number;
  lastVisit: string | null;
  spend: string | null;
  allergies: string[];
  tags: { id: string; name: string; color: string; auto: boolean; reason: string | null }[];
  anonymized: boolean;
};

export type SortHeader = { field: SortField; label: string; href: string; active: SortDir | null; align?: "right" };

type Selection = { ids: string[] } | { filters: GuestListFilters };

export function GuestTable({
  rows,
  total,
  filters,
  canManage,
  manualTags,
  segments,
  sortHeaders,
  emptyMessage,
  filterQuery,
}: {
  /** Query string de los filtros actuales (sin orden ni paginación), p. ej. "?tag=x". */
  filterQuery: string;
  rows: GuestRow[];
  total: number;
  filters: GuestListFilters;
  canManage: boolean;
  manualTags: TagOption[];
  segments: { id: string; name: string }[];
  sortHeaders: Record<SortField, SortHeader>;
  emptyMessage: React.ReactNode;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [allMatching, setAllMatching] = useState(false);
  const [dialog, setDialog] = useState<null | "tag" | "segment">(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const pageIds = rows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const count = allMatching ? total : selected.size;
  const selection: Selection = allMatching ? { filters } : { ids: [...selected] };

  function togglePage() {
    setAllMatching(false);
    setSelected((s) => {
      const next = new Set(s);
      if (allOnPage) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  }

  function toggle(id: string) {
    setAllMatching(false);
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clear() {
    setSelected(new Set());
    setAllMatching(false);
  }

  const exportHref = allMatching
    ? `/dashboard/guests/export${filterQuery}`
    : `/dashboard/guests/export?ids=${[...selected].join(",")}`;

  function done(text: string) {
    setDialog(null);
    setMessage({ ok: true, text });
    clear();
    router.refresh();
  }


  return (
    <div className="space-y-3">
      {message && (
        <p
          role="status"
          className={cn(
            "flex items-center justify-between rounded-xl px-4 py-2 text-sm",
            message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700",
          )}
        >
          {message.text}
          <button type="button" onClick={() => setMessage(null)} aria-label="Cerrar aviso">
            <X className="h-4 w-4" />
          </button>
        </p>
      )}

      {canManage && count > 0 && (
        <div
          className="sticky top-20 z-[5] flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--ink)] bg-[var(--ink)] px-4 py-2.5 text-sm text-white shadow-lg"
          role="region"
          aria-label="Acciones masivas"
        >
          <span className="font-semibold">
            {count} {count === 1 ? "seleccionado" : "seleccionados"}
          </span>
          {!allMatching && allOnPage && total > rows.length && (
            <button type="button" onClick={() => setAllMatching(true)} className="underline underline-offset-2">
              Seleccionar los {total} que cumplen los filtros
            </button>
          )}
          <div className="ml-auto flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white" onClick={() => setDialog("tag")}>
              <Tag className="h-4 w-4" aria-hidden /> Etiquetar
            </Button>
            <Button size="sm" variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white" onClick={() => setDialog("segment")}>
              <UsersRound className="h-4 w-4" aria-hidden /> Añadir a segmento
            </Button>
            <Button asChild size="sm" variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white">
              <a href={exportHref} download>
                <Download className="h-4 w-4" aria-hidden /> Exportar
              </a>
            </Button>
            <Button size="sm" variant="ghost" className="text-white/80 hover:bg-white/10 hover:text-white" onClick={clear}>
              Quitar selección
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-soft">
        {rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--muted)]">{emptyMessage}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="border-b border-[var(--line)] bg-[var(--bg)] text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                <tr>
                  {canManage && (
                    <th scope="col" className="w-10 px-3 py-3">
                      <input
                        type="checkbox"
                        checked={allOnPage}
                        onChange={togglePage}
                        aria-label="Seleccionar todos los de esta página"
                      />
                    </th>
                  )}
                  <SortTh h={sortHeaders.name} />
                  <th scope="col" className="px-3 py-3">Contacto</th>
                  <SortTh h={sortHeaders.visits} className="text-right" />
                  <SortTh h={sortHeaders.noShows} className="text-right" />
                  <SortTh h={sortHeaders.lastVisit} />
                  <SortTh h={sortHeaders.spend} className="text-right" />
                  <th scope="col" className="px-3 py-3">Etiquetas</th>
                  <th scope="col" className="px-3 py-3">Avisos</th>
                  <th scope="col" className="px-3 py-3">Com.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {rows.map((g) => {
                  const name = `${g.firstName} ${g.lastName ?? ""}`.trim();
                  const isSel = allMatching || selected.has(g.id);
                  return (
                    <tr key={g.id} className={cn("align-middle transition-colors hover:bg-[var(--bg)]", isSel && "bg-[var(--teal-soft)]/40")}>
                      {canManage && (
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={() => toggle(g.id)}
                            aria-label={`Seleccionar a ${name}`}
                          />
                        </td>
                      )}
                      <td className="px-3 py-2.5">
                        <Link href={`/dashboard/guests/${g.id}`} className="group flex items-center gap-3">
                          <GuestAvatar id={g.id} firstName={g.firstName} lastName={g.lastName} size="sm" vip={g.vip} />
                          <span className="min-w-0">
                            <span className="flex items-center gap-1 font-medium text-[var(--ink)] group-hover:underline">
                              <span className={cn("truncate", g.anonymized && "italic text-[var(--muted)]")}>{name}</span>
                              {g.vip && <Crown className="h-3.5 w-3.5 shrink-0 text-violet-600" aria-label="VIP" />}
                            </span>
                            {g.company && <span className="block truncate text-xs text-[var(--muted)]">{g.company}</span>}
                          </span>
                        </Link>
                      </td>
                      <td className="max-w-[14rem] px-3 py-2.5 text-xs text-[var(--muted)]">
                        {g.phone && <span className="block whitespace-nowrap text-[var(--text)]">{g.phone}</span>}
                        {g.email && <span className="block truncate" title={g.email}>{g.email}</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {g.visits}
                        <span className="block text-xs text-[var(--muted-2)]">{g.reservations} res.</span>
                      </td>
                      <td className={cn("px-3 py-2.5 text-right tabular-nums", g.noShows > 0 && "font-semibold text-red-600")}>
                        {g.noShows}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">{g.lastVisit ?? <span className="text-[var(--muted-2)]">—</span>}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                        {g.spend ?? <span className="text-[var(--muted-2)]">—</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex max-w-[16rem] flex-wrap gap-1">
                          {g.tags.map((t) => (
                            <span key={t.id} title={t.auto ? `Automática: ${t.reason ?? ""}` : undefined}>
                              <TagChip tag={{ name: t.auto ? `✦ ${t.name}` : t.name, color: t.color }} />
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        {g.allergies.length > 0 && (
                          <span
                            className="inline-flex max-w-[10rem] items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700"
                            title={`Alergias: ${g.allergies.join(", ")}`}
                          >
                            <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden />
                            <span className="truncate">{g.allergies.join(", ")}</span>
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={cn("text-xs font-medium", g.consent ? "text-emerald-700" : "text-[var(--muted-2)]")}
                          title={g.consentInfo}
                        >
                          {g.consent ? "Sí" : "No"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <BulkTagDialog
        open={dialog === "tag"}
        onClose={() => setDialog(null)}
        tags={manualTags}
        count={count}
        pending={pending}
        onSubmit={(tagId, add) =>
          startTransition(async () => {
            const res = await bulkTagAction(selection, tagId, add);
            if (!res.ok) return setMessage({ ok: false, text: res.error });
            const { selected = 0, changed = 0 } = res.data ?? {};
            const rest = selected - changed;
            done(
              (add ? `Etiqueta añadida a ${changed} de ${selected}` : `Etiqueta quitada a ${changed} de ${selected}`) +
                (rest > 0 ? (add ? ` (${rest} ya la tenían)` : ` (${rest} no la tenían)`) : ""),
            );
          })
        }
      />
      <BulkSegmentDialog
        open={dialog === "segment"}
        onClose={() => setDialog(null)}
        segments={segments}
        count={count}
        pending={pending}
        onSubmit={(target) =>
          startTransition(async () => {
            const res = await addToSegmentAction(selection, target);
            if (!res.ok) return setMessage({ ok: false, text: res.error });
            done(`${res.data?.added ?? 0} añadidos al segmento`);
          })
        }
      />
    </div>
  );
}

function SortTh({ h, className }: { h: SortHeader; className?: string }) {
  const Icon = h.active === "asc" ? ArrowUp : h.active === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <th
      scope="col"
      className={cn("px-3 py-3", className)}
      aria-sort={h.active === "asc" ? "ascending" : h.active === "desc" ? "descending" : "none"}
    >
      <Link
        href={h.href}
        scroll={false}
        className={cn(
          "inline-flex items-center gap-1 hover:text-[var(--ink)]",
          h.align === "right" && "flex-row-reverse",
          h.active && "text-[var(--ink)]",
        )}
      >
        {h.label}
        <Icon className={cn("h-3.5 w-3.5", !h.active && "opacity-40")} aria-hidden />
      </Link>
    </th>
  );
}

function BulkTagDialog({
  open,
  onClose,
  tags,
  count,
  pending,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  tags: TagOption[];
  count: number;
  pending: boolean;
  onSubmit: (tagId: string, add: boolean) => void;
}) {
  const [tagId, setTagId] = useState<string | null>(null);
  return (
    <Modal open={open} title={`Etiquetar ${count} ${count === 1 ? "cliente" : "clientes"}`} onClose={onClose}>
      {tags.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Crea antes una etiqueta en «Gestionar etiquetas».</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Etiqueta">
            {tags.map((t) => (
              <label
                key={t.id}
                className={cn(
                  "cursor-pointer rounded-full p-0.5 focus-within:ring-2 focus-within:ring-[var(--teal)]",
                  tagId === t.id && "ring-2 ring-[var(--ink)]",
                )}
              >
                <input type="radio" name="bulk-tag" className="sr-only" checked={tagId === t.id} onChange={() => setTagId(t.id)} />
                <TagChip tag={t} />
              </label>
            ))}
          </div>
          <p className="text-xs text-[var(--muted)]">Las etiquetas automáticas se asignan solas y no aparecen aquí.</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={!tagId || pending} onClick={() => tagId && onSubmit(tagId, false)}>
              Quitar etiqueta
            </Button>
            <Button disabled={!tagId || pending} onClick={() => tagId && onSubmit(tagId, true)}>
              {pending ? "Aplicando…" : "Añadir etiqueta"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function BulkSegmentDialog({
  open,
  onClose,
  segments,
  count,
  pending,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  segments: { id: string; name: string }[];
  count: number;
  pending: boolean;
  onSubmit: (target: { segmentId: string } | { name: string }) => void;
}) {
  const [segmentId, setSegmentId] = useState<string>("new");
  const [name, setName] = useState("");
  return (
    <Modal open={open} title={`Añadir ${count} ${count === 1 ? "cliente" : "clientes"} a un segmento`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(segmentId === "new" ? { name } : { segmentId });
        }}
      >
        <div className="space-y-1">
          <label htmlFor="bulk-seg" className="text-sm font-medium">
            Segmento
          </label>
          <select
            id="bulk-seg"
            value={segmentId}
            onChange={(e) => setSegmentId(e.target.value)}
            className="block h-11 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="new">+ Nuevo segmento</option>
            {segments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        {segmentId === "new" && (
          <div className="space-y-1">
            <label htmlFor="bulk-seg-name" className="text-sm font-medium">
              Nombre del segmento
            </label>
            <Input id="bulk-seg-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="Clientes del evento de Navidad" />
          </div>
        )}
        <p className="text-xs text-[var(--muted)]">
          Los segmentos se usan como audiencia de las campañas; solo recibirán comunicaciones quienes hayan dado su consentimiento.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={pending || (segmentId === "new" && !name.trim())}>
            {pending ? "Añadiendo…" : "Añadir"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
