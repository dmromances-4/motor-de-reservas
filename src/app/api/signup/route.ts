import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { restaurantSignupSchema } from "@/lib/validations";
import { legalAcceptanceData } from "@/domain/auth/legal-acceptance";
import { sendVerificationEmail } from "@/domain/auth/email-verification";
import {
  buildVenueCreateInput,
  resolveUniqueVenueSlug,
} from "@/domain/venue/create-venue";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = restaurantSignupSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: issue?.message ?? "Revisa los datos del formulario.",
        // La página de alta traduce el error según el campo.
        field: typeof issue?.path[0] === "string" ? issue.path[0] : undefined,
      },
      { status: 400 },
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (existing) {
    return NextResponse.json(
      { error: "Ese email ya tiene una cuenta. Inicia sesión o recupera tu contraseña.", code: "EMAIL_TAKEN" },
      { status: 409 },
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const slug = await resolveUniqueVenueSlug(parsed.data.venueName);

  const user = await prisma.user.create({
    data: {
      email: parsed.data.email,
      name: parsed.data.name,
      passwordHash,
      accountType: "STAFF",
      ...legalAcceptanceData(),
      memberships: {
        create: {
          role: "OWNER",
          venue: {
            // Nace con el progreso del asistente de alta (/onboarding).
            create: buildVenueCreateInput(parsed.data.venueName, slug),
          },
        },
      },
    },
    include: {
      memberships: { include: { venue: true } },
    },
  });

  // Enlace de verificación (24 h). Si el envío falla, el aviso del panel permite reenviarlo.
  await sendVerificationEmail(user.id);

  return NextResponse.json({
    user: { id: user.id, email: user.email },
    venue: user.memberships[0]?.venue,
  });
}
