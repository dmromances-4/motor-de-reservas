import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessSection, type Viewer } from "@/domain/dashboard/navigation";
import type { VenueRole } from "@/domain/venue/permissions";

/** Rol del usuario en el local activo (o null si es superadmin sin membresía). */
export async function getViewer(venueId: string | null): Promise<Viewer> {
  const session = await auth();
  const membership = session?.user?.memberships.find((m) => m.venueId === venueId);
  return {
    role: (membership?.role as VenueRole | undefined) ?? null,
    isSuperAdmin: session?.user?.isSuperAdmin ?? false,
  };
}

/**
 * Guarda de página: si el rol no puede usar la sección (p. ej. HOST en
 * Analítica o Campañas), vuelve al Resumen en vez de mostrarla.
 */
export async function requireDashboardSection(key: string, venueId: string | null) {
  if (!venueId) return;
  const viewer = await getViewer(venueId);
  if (!canAccessSection(key, viewer)) redirect("/dashboard");
  return viewer;
}
