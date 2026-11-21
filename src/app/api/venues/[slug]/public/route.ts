import { NextRequest, NextResponse } from "next/server";
import { getPublicWidgetVenue } from "@/domain/widget/service";

type Params = { params: Promise<{ slug: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { slug } = await params;
  const venue = await getPublicWidgetVenue(slug);
  if (!venue) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ venue });
}
