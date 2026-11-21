import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncGuests } from "@/domain/crm/crm-sync-service";

/**
 * Recalcula contadores y etiquetas automáticas de todos los locales (p. ej.
 * "En riesgo" cambia con el paso del tiempo). Programar 1–4 veces al día.
 * GET /api/cron/crm-sync  —  Authorization: Bearer $CRON_SECRET
 */
export async function GET(request: NextRequest) {
  const secret = request.headers.get("authorization");
  if (process.env.CRON_SECRET && secret !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const venues = await prisma.venue.findMany({
    where: { guests: { some: {} } },
    select: { id: true },
  });
  let guests = 0;
  let errors = 0;
  for (const v of venues) {
    try {
      guests += (await syncGuests(v.id)).guests;
    } catch (e) {
      errors++;
      console.error("[cron crm-sync]", v.id, e);
    }
  }
  return NextResponse.json({ venues: venues.length, guests, errors });
}
