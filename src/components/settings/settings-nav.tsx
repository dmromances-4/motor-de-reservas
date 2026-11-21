"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  ExternalLink,
  Gauge,
  Mail,
  Palette,
  Plug,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const SETTINGS_SECTIONS = [
  { href: "/dashboard/settings/profile", label: "Perfil del local", icon: Store },
  { href: "/dashboard/settings/schedules", label: "Horarios y turnos", icon: CalendarClock },
  { href: "/dashboard/settings/availability", label: "Disponibilidad y reglas", icon: Gauge },
  { href: "/dashboard/settings/policies", label: "Políticas y depósitos", icon: ShieldCheck },
  { href: "/dashboard/settings/widget", label: "Widget y canales", icon: Palette },
  { href: "/dashboard/settings/communications", label: "Comunicaciones", icon: Mail },
  { href: "/dashboard/settings/team", label: "Equipo", icon: Users },
  { href: "/dashboard/integrations", label: "Integraciones", icon: Plug, external: true },
] as const;

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones de ajustes" className="lg:sticky lg:top-24">
      <ul className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
        {SETTINGS_SECTIONS.map((section) => {
          const active = pathname === section.href || pathname.startsWith(`${section.href}/`);
          const Icon = section.icon;
          return (
            <li key={section.href} className="shrink-0">
              <Link
                href={section.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                  active
                    ? "bg-[var(--ink)] text-white"
                    : "text-[var(--text)] hover:bg-[var(--bg-2)] hover:text-[var(--ink)]",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {section.label}
                {"external" in section && section.external && (
                  <ExternalLink className="ml-auto hidden h-3.5 w-3.5 opacity-60 lg:block" aria-label="(otra sección)" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
