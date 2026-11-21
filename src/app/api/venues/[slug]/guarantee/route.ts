import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkoutSchema } from "@/lib/validations";
import { rateLimit } from "@/lib/rate-limit";
import { auth } from "@/lib/auth";
import { createWidgetGuaranteeCheckout } from "@/domain/payments/stripe-service";

type Params = { params: Promise<{ slug: string }> };

const bodySchema = checkoutSchema.extend({
  occasion: z.string().max(40).optional(),
  embed: z.boolean().optional(),
  lang: z.string().max(5).optional(),
});

/**
 * Widget público: si la reserva necesita garantía (tarjeta o depósito) crea la
 * sesión de Stripe Checkout y devuelve su URL; si no, `{ required: false }` y
 * el widget reserva directamente en /api/reservations.
 */
export async function POST(request: NextRequest, { params }: Params) {
  const ip = request.headers.get("x-forwarded-for") ?? "anonymous";
  if (!rateLimit(`guarantee:${ip}`, 10).success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const { slug } = await params;
  const parsed = bodySchema.safeParse({ ...(await request.json()), slug });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  if (!parsed.data.privacyAccepted) {
    return NextResponse.json({ error: "PRIVACY_REQUIRED" }, { status: 400 });
  }
  try {
    const session = await auth();
    const result = await createWidgetGuaranteeCheckout({
      ...parsed.data,
      dinerUserId: session?.user?.accountType === "DINER" ? session.user.id : undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error";
    const status =
      message === "SLOT_UNAVAILABLE"
        ? 409
        : message === "VENUE_NOT_FOUND"
          ? 404
          : message === "STRIPE_NOT_CONFIGURED"
            ? 503
            : 500;
    if (status === 500) {
      console.error("[guarantee]", error);
      return NextResponse.json({ error: "PAYMENT_ERROR" }, { status });
    }
    return NextResponse.json({ error: message }, { status });
  }
}
