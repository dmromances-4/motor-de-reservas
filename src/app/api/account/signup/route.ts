import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { dinerSignupSchema } from "@/lib/validations";
import { rateLimit } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/security-log";
import { passwordPolicyError } from "@/domain/auth/password-policy";
import { findUserByEmail } from "@/domain/auth/session-user";
import { normalizeEmail } from "@/domain/auth/tokens";
import { sendVerificationEmail } from "@/domain/auth/email-verification";
import {
  awardSignupBonus,
  processReferral,
} from "@/domain/marketplace/loyalty-service";

export async function POST(request: NextRequest) {
  const ip = clientIpFromHeaders(request.headers);
  if (!rateLimit(`signup:diner:${ip}`, 10, 60 * 60 * 1000).success) {
    return NextResponse.json(
      { error: "Demasiados registros desde esta conexión. Inténtalo más tarde." },
      { status: 429 },
    );
  }
  const body = await request.json().catch(() => null);
  const parsed = dinerSignupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Revisa los datos: nombre (mín. 2 caracteres), email válido y contraseña." },
      { status: 400 },
    );
  }
  const policyError = passwordPolicyError(parsed.data.password);
  if (policyError) return NextResponse.json({ error: policyError }, { status: 400 });

  const email = normalizeEmail(parsed.data.email);
  const existing = await findUserByEmail(email);
  if (existing) {
    return NextResponse.json(
      {
        error:
          "Ya existe una cuenta con ese email. Inicia sesión (o usa \"¿Has olvidado tu contraseña?\").",
      },
      { status: 409 },
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const referralCode = `REF-${email.split("@")[0].slice(0, 6).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const user = await prisma.user.create({
    data: {
      email,
      name: parsed.data.name,
      passwordHash,
      accountType: "DINER",
      referralCode,
    },
  });

  await awardSignupBonus(user.id);
  // Enlace de verificación (24 h). Si el envío falla, el aviso de la cuenta permite reenviarlo.
  await sendVerificationEmail(user.id);

  const ref = parsed.data.referralCode ?? body.referralCode;
  if (typeof ref === "string" && ref.trim()) {
    await processReferral(ref.trim().toUpperCase(), user.id);
  }

  return NextResponse.json({
    user: { id: user.id, email: user.email, accountType: user.accountType },
  });
}
