import type { Prisma } from "@/generated/prisma/client";
import { consentWhere } from "./consent";
import { ALLERGENS } from "./preferences";

export const PAGE_SIZES = [10, 20, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 20;

export const SORT_FIELDS = ["name", "visits", "noShows", "lastVisit", "spend", "createdAt"] as const;
export type SortField = (typeof SORT_FIELDS)[number];
export type SortDir = "asc" | "desc";

export const SORT_LABELS: Record<SortField, string> = {
  name: "Nombre",
  visits: "Visitas",
  noShows: "No-shows",
  lastVisit: "Última visita",
  spend: "Gasto",
  createdAt: "Alta",
};

/** Dirección por defecto al pulsar una columna por primera vez. */
export const DEFAULT_SORT_DIR: Record<SortField, SortDir> = {
  name: "asc",
  visits: "desc",
  noShows: "desc",
  lastVisit: "desc",
  spend: "desc",
  createdAt: "desc",
};

export const VISITED_WITHIN_OPTIONS = [7, 30, 90, 180, 365] as const;
export const INACTIVE_OPTIONS = [30, 60, 90, 180, 365] as const;

export type GuestListFilters = {
  q?: string;
  /** Ids de etiqueta seleccionados. */
  tagIds?: string[];
  /** "all": debe tener todas; "any": alguna. */
  tagMode?: "all" | "any";
  /** Consentimiento de comunicaciones: con ("yes") o sin ("no"). */
  consent?: "yes" | "no";
  minVisits?: number;
  maxVisits?: number;
  /** Ha venido en los últimos N días. */
  visitedWithinDays?: number;
  /** Ha venido alguna vez pero no en los últimos N días. */
  inactiveDays?: number;
  minNoShows?: number;
  /** "any" = cualquier alergia; o una clave de alérgeno concreta. */
  allergy?: string;
  vip?: boolean;
  /** Selección explícita (exportar seleccionados). */
  ids?: string[];
};

export type GuestListParams = GuestListFilters & {
  page: number;
  pageSize: PageSize;
  sort?: SortField;
  dir?: SortDir;
};

type RawParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function all(v: string | string[] | undefined): string[] {
  if (v == null) return [];
  return (Array.isArray(v) ? v : [v])
    .flatMap((s) => s.split(","))
    .map((s) => s.trim())
    .filter(Boolean);
}

function intParam(v: string | string[] | undefined, min = 0, max = 100_000): number | undefined {
  const s = first(v);
  if (s == null || s.trim() === "") return undefined;
  const n = Math.floor(Number(s));
  if (!Number.isFinite(n) || n < min) return undefined;
  return Math.min(n, max);
}

/** Lee y sanea filtros/ordenación/paginación desde los searchParams de la URL. */
export function parseGuestListParams(raw: RawParams): GuestListParams {
  const q = first(raw.q)?.trim().slice(0, 100) || undefined;
  const tagIds = [...new Set(all(raw.tag))].slice(0, 20);
  const tagMode = first(raw.tagmode) === "any" ? "any" : "all";
  const consentRaw = first(raw.consent);
  const consent = consentRaw === "1" ? "yes" : consentRaw === "0" ? "no" : undefined;
  const sizeNum = Number(first(raw.size));
  const pageSize = (PAGE_SIZES as readonly number[]).includes(sizeNum)
    ? (sizeNum as PageSize)
    : DEFAULT_PAGE_SIZE;
  const pageNum = Math.floor(Number(first(raw.page)));
  const page = Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1;
  const sortRaw = first(raw.sort);
  const sort = (SORT_FIELDS as readonly string[]).includes(sortRaw ?? "")
    ? (sortRaw as SortField)
    : undefined;
  const dirRaw = first(raw.dir);
  const dir: SortDir | undefined = sort
    ? dirRaw === "asc" || dirRaw === "desc"
      ? dirRaw
      : DEFAULT_SORT_DIR[sort]
    : undefined;
  const allergyRaw = first(raw.allergy)?.trim();
  const allergy =
    allergyRaw === "any" || (allergyRaw && allergyRaw in ALLERGENS) ? allergyRaw : undefined;
  const ids = all(raw.ids).slice(0, 1000);

  const params: GuestListParams = {
    q,
    tagIds: tagIds.length ? tagIds : undefined,
    tagMode: tagIds.length > 1 ? tagMode : undefined,
    consent,
    minVisits: intParam(raw.minv),
    maxVisits: intParam(raw.maxv),
    visitedWithinDays: intParam(raw.visited, 1, 3650),
    inactiveDays: intParam(raw.inactive, 1, 3650),
    minNoShows: intParam(raw.minns, 1),
    allergy,
    vip: first(raw.vip) === "1" || undefined,
    ids: ids.length ? ids : undefined,
    page,
    pageSize,
    sort,
    dir,
  };
  // Sin claves undefined: más fácil de comparar y serializar.
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined),
  ) as GuestListParams;
}

/** Serializa filtros a query string (para enlaces de paginación, ordenación y export). */
export function guestListQuery(
  params: Partial<GuestListParams>,
  overrides: Partial<GuestListParams> = {},
): string {
  const p = { ...params, ...overrides };
  const sp = new URLSearchParams();
  if (p.q) sp.set("q", p.q);
  for (const t of p.tagIds ?? []) sp.append("tag", t);
  if (p.tagMode === "any" && (p.tagIds?.length ?? 0) > 1) sp.set("tagmode", "any");
  if (p.consent) sp.set("consent", p.consent === "yes" ? "1" : "0");
  if (p.minVisits != null) sp.set("minv", String(p.minVisits));
  if (p.maxVisits != null) sp.set("maxv", String(p.maxVisits));
  if (p.visitedWithinDays) sp.set("visited", String(p.visitedWithinDays));
  if (p.inactiveDays) sp.set("inactive", String(p.inactiveDays));
  if (p.minNoShows) sp.set("minns", String(p.minNoShows));
  if (p.allergy) sp.set("allergy", p.allergy);
  if (p.vip) sp.set("vip", "1");
  if (p.ids?.length) sp.set("ids", p.ids.join(","));
  if (p.sort) {
    sp.set("sort", p.sort);
    if (p.dir && p.dir !== DEFAULT_SORT_DIR[p.sort]) sp.set("dir", p.dir);
  }
  if (p.pageSize && p.pageSize !== DEFAULT_PAGE_SIZE) sp.set("size", String(p.pageSize));
  if (p.page && p.page > 1) sp.set("page", String(p.page));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** Solo los filtros (sin paginación ni orden), p. ej. para exportar o crear un segmento. */
export function pickFilters(p: Partial<GuestListParams>): GuestListFilters {
  const filters: GuestListFilters = {};
  const keys: (keyof GuestListFilters)[] = [
    "q",
    "tagIds",
    "tagMode",
    "consent",
    "minVisits",
    "maxVisits",
    "visitedWithinDays",
    "inactiveDays",
    "minNoShows",
    "allergy",
    "vip",
    "ids",
  ];
  for (const k of keys) {
    if (p[k] !== undefined) (filters as Record<string, unknown>)[k] = p[k];
  }
  return filters;
}

export function countActiveFilters(f: GuestListFilters): number {
  return [
    f.q,
    f.tagIds?.length,
    f.consent,
    f.minVisits != null,
    f.maxVisits != null,
    f.visitedWithinDays,
    f.inactiveDays,
    f.minNoShows,
    f.allergy,
    f.vip,
    f.ids?.length,
  ].filter(Boolean).length;
}

const DAY = 86_400_000;

/** Cliente con alergias: un alérgeno concreto o cualquiera (estructurado o texto libre). */
export function allergyWhere(allergy: string): Prisma.GuestWhereInput {
  const keys = allergy === "any" ? Object.keys(ALLERGENS) : [allergy];
  const structured: Prisma.GuestWhereInput[] = keys.map((k) => ({
    preferences: { path: ["allergens"], array_contains: [k] },
  }));
  if (allergy !== "any") return { OR: structured };
  return {
    OR: [...structured, { AND: [{ allergies: { not: null } }, { NOT: { allergies: "" } }] }],
  };
}

/** Construye el where de Prisma del listado, siempre acotado al local. */
export function buildGuestListWhere(
  venueId: string,
  filters: GuestListFilters,
  now: Date = new Date(),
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
  if (filters.tagIds?.length) {
    if (filters.tagMode === "any") {
      and.push({ tagAssignments: { some: { tagId: { in: filters.tagIds } } } });
    } else {
      for (const tagId of filters.tagIds) and.push({ tagAssignments: { some: { tagId } } });
    }
  }
  if (filters.consent === "yes") and.push(consentWhere);
  if (filters.consent === "no") {
    and.push({ marketingEmail: false, marketingSms: false, marketingWhatsapp: false });
  }
  if (filters.minVisits != null || filters.maxVisits != null) {
    and.push({
      visitCount: {
        ...(filters.minVisits != null ? { gte: filters.minVisits } : {}),
        ...(filters.maxVisits != null ? { lte: filters.maxVisits } : {}),
      },
    });
  }
  if (filters.visitedWithinDays) {
    and.push({ lastVisitAt: { gte: new Date(now.getTime() - filters.visitedWithinDays * DAY) } });
  }
  if (filters.inactiveDays) {
    and.push({ lastVisitAt: { lt: new Date(now.getTime() - filters.inactiveDays * DAY) } });
  }
  if (filters.minNoShows) and.push({ noShowCount: { gte: filters.minNoShows } });
  if (filters.allergy) and.push(allergyWhere(filters.allergy));
  if (filters.vip) {
    and.push({
      OR: [{ isVip: true }, { tagAssignments: { some: { tag: { autoRule: "VIP" } } } }],
    });
  }
  if (filters.ids?.length) and.push({ id: { in: filters.ids } });
  return and.length ? { venueId, AND: and } : { venueId };
}

export function buildGuestOrderBy(
  sort: SortField | undefined,
  dir: SortDir | undefined,
): Prisma.GuestOrderByWithRelationInput[] {
  const d: SortDir = dir ?? (sort ? DEFAULT_SORT_DIR[sort] : "desc");
  switch (sort) {
    case "name":
      return [{ firstName: d }, { lastName: { sort: d, nulls: "last" } }, { id: "asc" }];
    case "visits":
      return [{ visitCount: d }, { id: "asc" }];
    case "noShows":
      return [{ noShowCount: d }, { id: "asc" }];
    case "lastVisit":
      return [{ lastVisitAt: { sort: d, nulls: "last" } }, { id: "asc" }];
    case "spend":
      return [{ lifetimeSpendCents: d }, { id: "asc" }];
    case "createdAt":
      return [{ createdAt: d }, { id: "asc" }];
    default:
      return [{ updatedAt: "desc" }, { id: "asc" }];
  }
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
