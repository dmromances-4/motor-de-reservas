import type { VenueRole } from "@/domain/venue/permissions";

/**
 * Navegación del panel: secciones, quién ve cada una y migas de pan. Puro y
 * testeado; la sidebar y las páginas (guardas de acceso) lo consumen.
 *
 * - "all": todo el equipo, HOST incluido.
 * - "manager": MANAGER, OWNER y superadmin (analítica, marketing, comisiones,
 *   integraciones). HOST no lo ve ni puede abrirlo.
 * - "superadmin": solo superadmin de la plataforma.
 */
export type SectionAudience = "all" | "manager" | "superadmin";

export type IconKey =
  | "overview"
  | "reservations"
  | "host"
  | "floor"
  | "analytics"
  | "guests"
  | "segments"
  | "campaigns"
  | "promos"
  | "commissions"
  | "integrations"
  | "settings"
  | "admin";

export type NavChild = { href: string; label: string; audience?: SectionAudience };

export type NavItem = {
  key: string;
  href: string;
  label: string;
  icon: IconKey;
  audience: SectionAudience;
  /** Coincidencia exacta (Resumen) en vez de por prefijo. */
  exact?: boolean;
  children?: NavChild[];
};

export type NavGroup = { key: string; title: string; items: NavItem[] };

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: "operacion",
    title: "Operación",
    items: [
      { key: "overview", href: "/dashboard", label: "Resumen", icon: "overview", audience: "all", exact: true },
      {
        key: "reservations",
        href: "/dashboard/reservations",
        label: "Reservas",
        icon: "reservations",
        audience: "all",
        children: [
          { href: "/dashboard/reservations", label: "Hoy y recién entradas" },
          { href: "/dashboard/reservations?view=upcoming", label: "Próximas" },
        ],
      },
      { key: "host", href: "/dashboard/host", label: "Host", icon: "host", audience: "all" },
      { key: "floor", href: "/dashboard/floor-plan", label: "Mapa de sala", icon: "floor", audience: "all" },
    ],
  },
  {
    key: "clientes",
    title: "Clientes",
    items: [
      {
        key: "guests",
        href: "/dashboard/guests",
        label: "Clientes",
        icon: "guests",
        audience: "all",
        children: [
          { href: "/dashboard/guests", label: "Todos" },
          { href: "/dashboard/guests/duplicates", label: "Duplicados", audience: "manager" },
          { href: "/dashboard/guests/auto-tags", label: "Etiquetas automáticas" },
        ],
      },
      { key: "segments", href: "/dashboard/segments", label: "Segmentos", icon: "segments", audience: "manager" },
    ],
  },
  {
    key: "negocio",
    title: "Negocio",
    items: [
      { key: "analytics", href: "/dashboard/analytics", label: "Analítica", icon: "analytics", audience: "manager" },
      { key: "campaigns", href: "/dashboard/campaigns", label: "Campañas", icon: "campaigns", audience: "manager" },
      { key: "promos", href: "/dashboard/promos", label: "Promos", icon: "promos", audience: "manager" },
      { key: "commissions", href: "/dashboard/commissions", label: "Comisiones", icon: "commissions", audience: "manager" },
    ],
  },
  {
    key: "configuracion",
    title: "Configuración",
    items: [
      { key: "integrations", href: "/dashboard/integrations", label: "Integraciones", icon: "integrations", audience: "manager" },
      {
        key: "settings",
        href: "/dashboard/settings",
        label: "Ajustes",
        icon: "settings",
        audience: "all",
        children: [
          { href: "/dashboard/settings/profile", label: "Perfil del local" },
          { href: "/dashboard/settings/schedules", label: "Horarios" },
          { href: "/dashboard/settings/availability", label: "Disponibilidad" },
          { href: "/dashboard/settings/policies", label: "Políticas y depósitos" },
          { href: "/dashboard/settings/widget", label: "Widget" },
          { href: "/dashboard/settings/communications", label: "Comunicaciones" },
          { href: "/dashboard/settings/team", label: "Equipo" },
        ],
      },
      { key: "admin", href: "/dashboard/admin", label: "Super admin", icon: "admin", audience: "superadmin" },
    ],
  },
];

export type Viewer = { role: VenueRole | null; isSuperAdmin: boolean };

export function canSee(audience: SectionAudience | undefined, viewer: Viewer): boolean {
  if (viewer.isSuperAdmin) return true;
  switch (audience ?? "all") {
    case "all":
      return true;
    case "manager":
      return viewer.role === "OWNER" || viewer.role === "MANAGER";
    case "superadmin":
      return false;
  }
}

/** Grupos y entradas visibles para el usuario (grupos vacíos fuera). */
export function visibleNav(viewer: Viewer): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items
      .filter((i) => canSee(i.audience, viewer))
      .map((i) => ({ ...i, children: i.children?.filter((c) => canSee(c.audience, viewer)) })),
  })).filter((g) => g.items.length > 0);
}

export function findSection(key: string): NavItem | undefined {
  for (const g of NAV_GROUPS) for (const i of g.items) if (i.key === key) return i;
  return undefined;
}

export function canAccessSection(key: string, viewer: Viewer): boolean {
  const s = findSection(key);
  return s ? canSee(s.audience, viewer) : false;
}

/** ¿Está activa la entrada para esta ruta? (sin query string) */
export function isActive(item: Pick<NavItem, "href" | "exact">, pathname: string): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export type Crumb = { label: string; href: string | null };

const EXTRA_SEGMENTS: Record<string, string> = {
  account: "Mi cuenta",
  compare: "Comparar",
  export: "Exportar",
  new: "Nuevo",
};

/**
 * Migas de pan a partir de la ruta: Panel › Sección › Subsección › Detalle.
 * Los segmentos que parecen ids (cuid, uuid, números) se muestran como
 * "Detalle"; el último elemento no lleva enlace.
 */
export function breadcrumbsFor(pathname: string): Crumb[] {
  const clean = pathname.split("?")[0].replace(/\/+$/, "") || "/dashboard";
  const crumbs: Crumb[] = [{ label: "Panel", href: "/dashboard" }];
  if (clean === "/dashboard") return [{ label: "Resumen", href: null }];
  const parts = clean.split("/").filter(Boolean).slice(1);
  let href = "/dashboard";
  const allItems = NAV_GROUPS.flatMap((g) => g.items);
  for (const part of parts) {
    href += `/${part}`;
    const item = allItems.find((i) => i.href === href);
    const child = allItems.flatMap((i) => i.children ?? []).find((c) => c.href === href);
    const label =
      item?.label ??
      child?.label ??
      EXTRA_SEGMENTS[part] ??
      (/^[a-z0-9]{20,}$|^[0-9a-f-]{32,}$|^\d+$/i.test(part) ? "Detalle" : decodeURIComponent(part));
    crumbs.push({ label, href });
  }
  crumbs[crumbs.length - 1] = { ...crumbs[crumbs.length - 1], href: null };
  return crumbs;
}
