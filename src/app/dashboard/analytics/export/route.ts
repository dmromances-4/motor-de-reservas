import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveVenueId } from "@/lib/venue-context";
import { getViewer } from "@/lib/dashboard-access";
import { canAccessSection } from "@/domain/dashboard/navigation";
import { loadAnalyticsReport } from "@/domain/analytics/analytics-service";
import { analyticsCsv } from "@/domain/analytics/csv";
import { parseAnalyticsRange } from "@/domain/analytics/range";

/** CSV de la analítica del local activo (mismo periodo que la página). */
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) return new Response("No autenticado", { status: 401 });
  const venueId = await getActiveVenueId();
  if (!venueId) return new Response("Sin local", { status: 404 });
  if (!canAccessSection("analytics", await getViewer(venueId))) {
    return new Response("Sin permiso", { status: 403 });
  }
  const venue = await prisma.venue.findUnique({ where: { id: venueId }, select: { name: true, slug: true, timezone: true } });
  if (!venue) return new Response("Sin local", { status: 404 });

  const params = new URL(request.url).searchParams;
  const range = parseAnalyticsRange(
    { range: params.get("range"), from: params.get("from"), to: params.get("to") },
    new Date(),
    venue.timezone,
  );
  const report = await loadAnalyticsReport(venueId, venue.timezone, range);
  const csv = analyticsCsv({
    venueName: venue.name,
    range,
    kpis: report.kpis,
    daily: report.daily,
    previousDaily: report.previousDaily,
  });
  const filename = `analitica-${venue.slug}-${range.from}_${range.to}.csv`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
