import type { Prisma } from "@/generated/prisma/client";
import { consentWhere } from "./consent";

export const PAGE_SIZES = [10, 20, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 20;

export type GuestListFilters = {
  q?: string;
  tagId?: string;
  consentOnly?: boolean;
};

export type GuestListParams = GuestListFilters & {
  page: number;
  pageSize: PageSize;
};

type RawParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Lee y sanea filtros/paginación desde los searchParams de la URL. */
export function parseGuestListParams(raw: RawParams): GuestListParams {
  const q = first(raw.q)?.trim().slice(0, 100) || undefined;
  const tagId = first(raw.tag)?.trim() || undefined;
  const consentOnly = first(raw.consent) === "1";
  const sizeNum = Number(first(raw.size));
  const pageSize = (PAGE_SIZES as readonly number[]).includes(sizeNum)
    ? (sizeNum as PageSize)
    : DEFAULT_PAGE_SIZE;
  const pageNum = Math.floor(Number(first(raw.page)));
  const page = Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1;
  return { q, tagId, consentOnly, page, pageSize };
}

/** Serializa filtros a query string (para enlaces de paginación y export). */
export function guestListQuery(
  params: Partial<GuestListParams>,
  overrides: Partial<GuestListParams> = {},
): string {
  const p = { ...params, ...overrides };
  const sp = new URLSearchParams();
  if (p.q) sp.set("q", p.q);
  if (p.tagId) sp.set("tag", p.tagId);
  if (p.consentOnly) sp.set("consent", "1");
  if (p.pageSize && p.pageSize !== DEFAULT_PAGE_SIZE) sp.set("size", String(p.pageSize));
  if (p.page && p.page > 1) sp.set("page", String(p.page));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** Construye el where de Prisma del listado, siempre acotado al local. */
export function buildGuestListWhere(
  venueId: string,
  filters: GuestListFilters,
): Prisma.GuestWhereInput {
  const and: Prisma.GuestWhereInput[] = [];
  if (filters.q) {
    const q = filters.q;
    const digits = q.replace(/\D/g, "");
    const or: Prisma.GuestWhereInput[] = [
      { firstName: { contains: q, mode: "insensitive" } },
      { lastName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { company: { contains: q, mode: "insensitive" } },
      { phone: { contains: q } },
    ];
    if (digits.length >= 3 && digits !== q) or.push({ phone: { contains: digits } });
    and.push({ OR: or });
  }
  if (filters.tagId) {
    and.push({ tagAssignments: { some: { tagId: filters.tagId } } });
  }
  if (filters.consentOnly) {
    and.push(consentWhere);
  }
  return and.length ? { venueId, AND: and } : { venueId };
}

export function totalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * Agrega el groupBy (guestId, status) de reservas en contadores por cliente.
 * Reservas = todas salvo canceladas; no shows = estado NO_SHOW.
 */
export function aggregateReservationCounts(
  rows: Array<{ guestId: string; status: string; _count: { _all: number } }>,
): Map<string, { reservations: number; noShows: number }> {
  const map = new Map<string, { reservations: number; noShows: number }>();
  for (const r of rows) {
    const entry = map.get(r.guestId) ?? { reservations: 0, noShows: 0 };
    if (r.status !== "CANCELLED") entry.reservations += r._count._all;
    if (r.status === "NO_SHOW") entry.noShows += r._count._all;
    map.set(r.guestId, entry);
  }
  return map;
}
