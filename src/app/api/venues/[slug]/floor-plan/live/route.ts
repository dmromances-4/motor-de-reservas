import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getLiveFloor } from "@/domain/floor-plan/floor-plan-service";

/**
 * Foto en vivo del plano para el mapa de sala (polling del cliente).
 * `?service=<id>|all`; sin parámetro, el turno en curso.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await params;
  const venue = await prisma.venue.findFirst({
    where: { OR: [{ slug }, { id: slug }] },
    select: { id: true },
  });
  if (!venue) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isMember = session.user.memberships.some((m) => m.venueId === venue.id);
  if (!isMember && !session.user.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const floor = await getLiveFloor(venue.id, {
    serviceId: request.nextUrl.searchParams.get("service"),
  });
  if (!floor) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(floor, { headers: { "Cache-Control": "no-store" } });
}
