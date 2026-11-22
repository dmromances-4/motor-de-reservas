import { describe, expect, it } from "vitest";
import { breadcrumbsFor, canAccessSection, isActive, visibleNav } from "./navigation";

const keys = (v: ReturnType<typeof visibleNav>) => v.flatMap((g) => g.items.map((i) => i.key));

describe("visibleNav", () => {
  it("HOST no ve analítica, marketing ni super admin", () => {
    const host = visibleNav({ role: "HOST", isSuperAdmin: false });
    expect(keys(host)).toEqual(["overview", "reservations", "host", "floor", "guests", "settings"]);
    // Duplicados es de encargado.
    const guests = host.flatMap((g) => g.items).find((i) => i.key === "guests")!;
    expect(guests.children?.map((c) => c.label)).not.toContain("Duplicados");
    // El grupo "Negocio" desaparece entero.
    expect(host.map((g) => g.key)).not.toContain("negocio");
  });
  it("OWNER y MANAGER ven analítica pero no super admin", () => {
    for (const role of ["OWNER", "MANAGER"] as const) {
      const k = keys(visibleNav({ role, isSuperAdmin: false }));
      expect(k).toContain("analytics");
      expect(k).not.toContain("admin");
    }
  });
  it("super admin lo ve todo", () => {
    expect(keys(visibleNav({ role: null, isSuperAdmin: true }))).toContain("admin");
  });
  it("guardas de sección", () => {
    expect(canAccessSection("analytics", { role: "HOST", isSuperAdmin: false })).toBe(false);
    expect(canAccessSection("analytics", { role: "MANAGER", isSuperAdmin: false })).toBe(true);
    expect(canAccessSection("nope", { role: "OWNER", isSuperAdmin: false })).toBe(false);
  });
});

describe("isActive", () => {
  it("Resumen solo exacto; el resto por prefijo de segmento", () => {
    expect(isActive({ href: "/dashboard", exact: true }, "/dashboard/guests")).toBe(false);
    expect(isActive({ href: "/dashboard/guests" }, "/dashboard/guests/abc")).toBe(true);
    expect(isActive({ href: "/dashboard/guests" }, "/dashboard/guestsx")).toBe(false);
  });
});

describe("breadcrumbsFor", () => {
  it("resumen", () => {
    expect(breadcrumbsFor("/dashboard")).toEqual([{ label: "Resumen", href: null }]);
  });
  it("sección y subsección de ajustes", () => {
    expect(breadcrumbsFor("/dashboard/settings/team")).toEqual([
      { label: "Panel", href: "/dashboard" },
      { label: "Ajustes", href: "/dashboard/settings" },
      { label: "Equipo", href: null },
    ]);
  });
  it("ids como Detalle", () => {
    expect(breadcrumbsFor("/dashboard/guests/cmwrldzct00042k5h9x6w3e50").map((c) => c.label)).toEqual([
      "Panel",
      "Clientes",
      "Detalle",
    ]);
    expect(breadcrumbsFor("/dashboard/guests/duplicates/compare").map((c) => c.label)).toEqual([
      "Panel",
      "Clientes",
      "Duplicados",
      "Comparar",
    ]);
  });
});
