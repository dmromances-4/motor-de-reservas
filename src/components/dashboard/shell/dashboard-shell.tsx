"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { Wordmark } from "@/components/ui/wordmark";
import type { NavGroup } from "@/domain/dashboard/navigation";
import { SidebarNav } from "./sidebar-nav";
import { Breadcrumbs } from "./breadcrumbs";

const COLLAPSE_KEY = "dashboard.sidebarCollapsed";

/**
 * Esqueleto del panel. Escritorio (≥ lg): sidebar fija a la izquierda,
 * plegable a solo iconos (se recuerda en este navegador). Móvil y tablet:
 * la sidebar es un cajón que abre el botón de menú; el contenido ocupa todo
 * el ancho y nunca queda tapado.
 */
export function DashboardShell({
  groups,
  headerActions,
  venueSwitcher,
  children,
}: {
  groups: NavGroup[];
  headerActions: React.ReactNode;
  venueSwitcher: React.ReactNode;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferencia local leída tras hidratar
      if (window.localStorage.getItem(COLLAPSE_KEY) === "1") setCollapsed(true);
    } catch {
      /* almacenamiento no disponible */
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {
        /* sin almacenamiento */
      }
      return !c;
    });
  };

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  // Cerrar el cajón al cambiar de página.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con la navegación
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.querySelector<HTMLElement>("a,button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [drawerOpen, closeDrawer]);

  const brand = (
    <div className="px-3">
      <Wordmark tone="light" />
      <p
        className="mt-2 text-[0.62rem] font-semibold uppercase tracking-[0.28em]"
        style={{ color: "rgba(223, 226, 242, 0.45)" }}
      >
        Panel de control
      </p>
    </div>
  );

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: "var(--bg)" }}>
      {/* Escritorio */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col overflow-y-auto overflow-x-hidden py-6 transition-[width] duration-200 lg:flex ${
          collapsed ? "w-[4.5rem] px-2" : "w-64 px-4"
        }`}
        style={{ backgroundColor: "var(--ink)", color: "#dfe2f2" }}
        aria-label="Barra lateral"
      >
        <div className={`mb-7 flex items-start ${collapsed ? "justify-center" : "justify-between"}`}>
          {!collapsed && brand}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Desplegar menú lateral" : "Plegar menú lateral"}
            aria-expanded={!collapsed}
            title={collapsed ? "Desplegar menú" : "Plegar menú"}
            className="rounded-lg p-2 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
            style={{ color: "rgba(223,226,242,0.7)" }}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" aria-hidden /> : <PanelLeftClose className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        <Suspense>
          <SidebarNav groups={groups} collapsed={collapsed} />
        </Suspense>
      </aside>

      {/* Móvil / tablet: cajón */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú del panel">
          <div className="absolute inset-0 bg-black/45" onClick={closeDrawer} aria-hidden />
          <div
            ref={drawerRef}
            className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col overflow-y-auto px-4 py-5 shadow-2xl"
            style={{ backgroundColor: "var(--ink)", color: "#dfe2f2" }}
          >
            <div className="mb-6 flex items-start justify-between">
              {brand}
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Cerrar menú"
                className="rounded-lg p-2 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <Suspense>
              <SidebarNav groups={groups} onNavigate={() => setDrawerOpen(false)} />
            </Suspense>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 border-b px-3 py-2.5 sm:px-6 lg:px-8"
          style={{
            borderColor: "var(--line)",
            backgroundColor: "rgba(246, 248, 255, 0.9)",
            backdropFilter: "blur(10px)",
          }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir menú"
              aria-expanded={drawerOpen}
              className="-ml-1 rounded-lg p-2 text-[var(--ink)] outline-none hover:bg-[var(--bg-2)] focus-visible:ring-2 focus-visible:ring-[var(--teal)] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <div className="min-w-0 flex-1">{venueSwitcher}</div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">{headerActions}</div>
          </div>
        </header>
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
          <Breadcrumbs />
          {children}
        </main>
      </div>
    </div>
  );
}
