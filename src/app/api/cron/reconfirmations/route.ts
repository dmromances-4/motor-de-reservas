import { NextRequest, NextResponse } from "next/server";
import { processReconfirmationRequests } from "@/domain/notifications/service";

/**
 * Envía el "Recordatorio de reconfirmación" N días antes de cada reserva
 * (configurable por local en Ajustes → Comunicaciones). Programar cada hora.
 * GET /api/cron/reconfirmations  —  Authorization: Bearer $CRON_SECRET
 */
export async function GET(request: NextRequest) {
  const secret = request.headers.get("authorization");
  if (
    process.env.CRON_SECRET &&
    secret !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await processReconfirmationRequests();
  return NextResponse.json(result);
}
