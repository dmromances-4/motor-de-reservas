import { getCrmAccess } from "@/lib/crm-access";
import { parseGuestListParams, pickFilters } from "@/domain/crm/guest-list";
import { exportGuestsCsv } from "@/domain/crm/guest-service";

/**
 * Descarga CSV (UTF-8 con BOM, separador `;`) respetando los filtros activos
 * del listado o la selección (`ids`). Solo MANAGER/OWNER.
 */
export async function GET(request: Request) {
  let access;
  try {
    access = await getCrmAccess();
  } catch {
    return new Response("No autorizado", { status: 401 });
  }
  if (!access.canManage) return new Response("Prohibido", { status: 403 });

  const url = new URL(request.url);
  const raw: Record<string, string[]> = {};
  for (const k of new Set(url.searchParams.keys())) raw[k] = url.searchParams.getAll(k);
  const filters = pickFilters(parseGuestListParams(raw));
  const csv = await exportGuestsCsv(access.venueId, filters);
  const date = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientes-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
