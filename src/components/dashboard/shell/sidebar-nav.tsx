"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Calendar,
  Coins,
  LayoutDashboard,
  Map as MapIcon,
  Megaphone,
  Plug,
  Settings,
  ShieldCheck,
  Tag,
  UserCircle,
  Users,
  Utensils,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { isActive, type IconKey, type NavGroup } from "@/domain/dashboard/navigation";

export const NAV_ICONS: Record<IconKey, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  reservations: Calendar,
  host: Utensils,
  floor: MapIcon,
  analytics: BarChart3,
  guests: Users,
  segments: UserCircle,
  campaigns: Megaphone,
  promos: Tag,
  commissions: Coins,
  integrations: Plug,
  settings: Settings,
  admin: ShieldCheck,
};

function childActive(href: string, pathname: string, search: string) {
  const [path, query] = href.split("?");
  if (query) return pathname === path && search.includes(query);
  return pathname === path && !search.includes("view=");
}

/**
 * Navegación agrupada del panel. `collapsed` = solo iconos (escritorio); en ese
 * modo el nombre va en `aria-label` y `title`, nunca solo el icono.
 */
export function SidebarNav({
  groups,
  collapsed = false,
  onNavigate,
}: {
  groups: NavGroup[];
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  return (
    <nav aria-label="Secciones del panel" className="space-y-6">
      {groups.map((group) => (
        <div key={group.key}>
          {collapsed ? (
            <div className="mx-3 mb-2 h-px" style={{ backgroundColor: "rgba(223,226,242,0.1)" }} aria-hidden />
          ) : (
            <p
              className="px-3 pb-2 text-[0.6rem] font-semibold uppercase tracking-[0.26em]"
              style={{ color: "rgba(223, 226, 242, 0.45)" }}
            >
              {group.title}
            </p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = NAV_ICONS[item.icon];
              const active = isActive(item, pathname);
              const showChildren = !collapsed && active && (item.children?.length ?? 0) > 1;
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl py-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                      collapsed ? "justify-center px-0" : "px-3",
                    )}
                    style={
                      active
                        ? { backgroundColor: "rgba(60, 204, 190, 0.14)", color: "#ffffff" }
                        : { color: "rgba(223, 226, 242, 0.75)" }
                    }
                  >
                    <span
                      aria-hidden
                      className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full"
                      style={{ backgroundColor: active ? "var(--teal)" : "transparent" }}
                    />
                    <Icon
                      aria-hidden
                      className="h-[1.05rem] w-[1.05rem] shrink-0"
                      style={{ color: active ? "var(--teal)" : "rgba(223, 226, 242, 0.6)" }}
                    />
                    {!collapsed && (
                      <span className={cn("truncate", active ? "font-semibold" : "font-medium")}>{item.label}</span>
                    )}
                  </Link>
                  {showChildren && (
                    <ul className="mb-1 ml-9 mt-1 space-y-0.5 border-l pl-3" style={{ borderColor: "rgba(223,226,242,0.12)" }}>
                      {item.children!.map((c) => {
                        const on = childActive(c.href, pathname, search);
                        return (
                          <li key={c.href}>
                            <Link
                              href={c.href}
                              onClick={onNavigate}
                              aria-current={on ? "page" : undefined}
                              className="block rounded-lg px-2 py-1.5 text-[0.8rem] outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
                              style={{ color: on ? "#ffffff" : "rgba(223, 226, 242, 0.6)", fontWeight: on ? 600 : 400 }}
                            >
                              {c.label}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
