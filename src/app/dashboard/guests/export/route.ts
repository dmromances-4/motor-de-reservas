import { auth, requireVenueAccess } from "@/lib/auth";
import { getActiveVenueId } from "@/lib/venue-context";
import { parseGuestListParams } from "@/domain/crm/guest-list";
import { exportGuestsCsv } from "@/domain/crm/guest-service";

/** Descarga CSV (UTF-8 con BOM, separador `;`) respetando los filtros activos del listado. */
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) return new Response("No autorizado", { status: 401 });
  const venueId = await getActiveVenueId();
  if (!venueId) return new Response("Sin local activo", { status: 403 });
  try {
    await requireVenueAccess(venueId);
  } catch {
    return new Response("Prohibido", { status: 403 });
  }

  const url = new URL(request.url);
  const { q, tagId, consentOnly } = parseGuestListParams(
    Object.fromEntries(url.searchParams.entries()),
  );
  const csv = await exportGuestsCsv(venueId, { q, tagId, consentOnly });
  const date = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientes-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
