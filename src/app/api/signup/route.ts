import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signupSchema } from "@/lib/validations";
import {
  buildVenueCreateInput,
  resolveUniqueVenueSlug,
} from "@/domain/venue/create-venue";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (existing) {
    return NextResponse.json({ error: "Email already registered" }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const slug = await resolveUniqueVenueSlug(parsed.data.venueName);

  const user = await prisma.user.create({
    data: {
      email: parsed.data.email,
      name: parsed.data.name,
      passwordHash,
      accountType: "STAFF",
      memberships: {
        create: {
          role: "OWNER",
          venue: {
            create: buildVenueCreateInput(parsed.data.venueName, slug),
          },
        },
      },
    },
    include: {
      memberships: { include: { venue: true } },
    },
  });

  return NextResponse.json({
    user: { id: user.id, email: user.email },
    venue: user.memberships[0]?.venue,
  });
}
