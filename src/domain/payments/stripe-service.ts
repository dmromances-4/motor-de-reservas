import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { calculateCommission } from "./commission";
import {
  assertSlotBookable,
  createMarketplaceReservation,
  createReservation,
} from "@/domain/reservations/service";
import { noShowPenaltyCents, resolveGuarantee } from "./guarantee";
import { getPlatformDiscountBps } from "@/domain/marketplace/loyalty-service";

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_NOT_CONFIGURED");
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

export type CheckoutDraft = {
  slug: string;
  serviceId: string;
  dateTime: string;
  partySize: number;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  notes?: string;
  allergies?: string;
  dinerUserId?: string;
  promoCode?: string;
  occasion?: string;
  marketingEmail?: boolean;
  marketingPhone?: boolean;
};

export async function createDepositCheckoutSession(draft: CheckoutDraft) {
  const stripe = getStripe();
  const venue = await prisma.venue.findUnique({
    where: { slug: draft.slug },
  });

  if (!venue || !venue.isListedOnMarketplace) {
    throw new Error("VENUE_NOT_FOUND");
  }

  let depositCents = venue.depositAmountCents;
  if (depositCents <= 0) {
    throw new Error("NO_DEPOSIT_REQUIRED");
  }

  if (draft.dinerUserId) {
    const diner = await prisma.user.findUnique({
      where: { id: draft.dinerUserId },
      select: { loyaltyPoints: true },
    });
    if (diner) {
      const tierBps = getPlatformDiscountBps(diner.loyaltyPoints);
      if (tierBps > 0) {
        const tierDiscount = Math.floor((depositCents * tierBps) / 10000);
        depositCents = Math.max(0, depositCents - tierDiscount);
      }
    }
  }

  if (depositCents <= 0) {
    throw new Error("NO_DEPOSIT_REQUIRED");
  }

  const baseUrl = process.env.AUTH_URL ?? "http://localhost:3000";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    customer_email: draft.email,
    line_items: [
      {
        price_data: {
          currency: venue.currency.toLowerCase(),
          unit_amount: depositCents,
          product_data: {
            name: `Depósito reserva — ${venue.name}`,
            description: `${draft.partySize} comensales · ${new Date(draft.dateTime).toLocaleString("es-ES")}`,
          },
        },
        quantity: 1,
      },
    ],
    success_url: `${baseUrl}/account/reservations?payment=success`,
    cancel_url: `${baseUrl}/venues/${draft.slug}?payment=cancelled`,
    metadata: {
      slug: draft.slug,
      serviceId: draft.serviceId,
      dateTime: draft.dateTime,
      partySize: String(draft.partySize),
      firstName: draft.firstName,
      lastName: draft.lastName ?? "",
      email: draft.email,
      phone: draft.phone ?? "",
      notes: draft.notes ?? "",
      allergies: draft.allergies ?? "",
      dinerUserId: draft.dinerUserId ?? "",
      promoCode: draft.promoCode ?? "",
      marketingEmail: draft.marketingEmail ? "1" : "",
      marketingPhone: draft.marketingPhone ? "1" : "",
      depositAmountCents: String(depositCents),
      commissionBps: String(venue.marketplaceCommissionBps),
    },
  });

  return { url: session.url, sessionId: session.id };
}

function appBase() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

export type WidgetGuaranteeCheckout =
  | { required: false }
  | { required: true; url: string | null; sessionId: string };

/**
 * Widget público: si la reserva necesita garantía según la política del
 * local, crea una sesión de Stripe Checkout (pago del depósito o guardado de
 * tarjeta) y la reserva se crea en el webhook. Si no la necesita devuelve
 * `required: false` y el widget reserva directamente.
 */
export async function createWidgetGuaranteeCheckout(
  draft: CheckoutDraft & { embed?: boolean; lang?: string },
): Promise<WidgetGuaranteeCheckout> {
  const venue = await prisma.venue.findUnique({ where: { slug: draft.slug } });
  if (!venue || !venue.isActive) throw new Error("VENUE_NOT_FOUND");

  const requirement = resolveGuarantee(venue, draft.partySize, draft.dateTime.slice(0, 10));
  if (!requirement.required) return { required: false };

  await assertSlotBookable({
    venueId: venue.id,
    serviceId: draft.serviceId,
    dateTime: draft.dateTime,
    partySize: draft.partySize,
  });

  const stripe = getStripe();
  const back = `${appBase()}/book/${draft.slug}`;
  const query = new URLSearchParams();
  if (draft.embed) query.set("embed", "1");
  if (draft.lang) query.set("lang", draft.lang);
  const success = new URLSearchParams(query);
  success.set("payment", "success");
  const cancel = new URLSearchParams(query);
  cancel.set("payment", "cancelled");

  const metadata: Record<string, string> = {
    slug: draft.slug,
    serviceId: draft.serviceId,
    dateTime: draft.dateTime,
    partySize: String(draft.partySize),
    firstName: draft.firstName,
    lastName: draft.lastName ?? "",
    email: draft.email,
    phone: draft.phone ?? "",
    notes: draft.notes ?? "",
    allergies: draft.allergies ?? "",
    occasion: draft.occasion ?? "",
    promoCode: draft.promoCode ?? "",
    dinerUserId: draft.dinerUserId ?? "",
    marketingEmail: draft.marketingEmail ? "1" : "",
    marketingPhone: draft.marketingPhone ? "1" : "",
  };
  const when = new Date(draft.dateTime).toLocaleString("es-ES", { timeZone: venue.timezone });

  if (requirement.mode === "DEPOSIT") {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: draft.email,
      line_items: [
        {
          price_data: {
            currency: venue.currency.toLowerCase(),
            unit_amount: requirement.perPersonCents,
            product_data: {
              name: `Depósito de reserva — ${venue.name}`,
              description: `${draft.partySize} comensales · ${when}`,
            },
          },
          quantity: draft.partySize,
        },
      ],
      success_url: `${back}?${success}`,
      cancel_url: `${back}?${cancel}`,
      metadata: {
        ...metadata,
        kind: "widget_deposit",
        depositAmountCents: String(requirement.amountCents),
      },
    });
    return { required: true, url: session.url, sessionId: session.id };
  }

  // Garantía con tarjeta: se guarda el método de pago (SetupIntent) para poder
  // cobrar la penalización por no-show.
  const customer = await stripe.customers.create({
    email: draft.email,
    name: [draft.firstName, draft.lastName].filter(Boolean).join(" "),
    metadata: { venueId: venue.id },
  });
  const session = await stripe.checkout.sessions.create({
    mode: "setup",
    payment_method_types: ["card"],
    customer: customer.id,
    currency: venue.currency.toLowerCase(),
    success_url: `${back}?${success}`,
    cancel_url: `${back}?${cancel}`,
    metadata: { ...metadata, kind: "widget_card", stripeCustomerId: customer.id },
  });
  return { required: true, url: session.url, sessionId: session.id };
}

async function handleWidgetGuaranteeCompleted(session: Stripe.Checkout.Session) {
  const meta = session.metadata!;
  const existing = await prisma.paymentEvent.findUnique({
    where: { stripeEventId: session.id },
  });
  if (existing) return null;

  const base = {
    slug: meta.slug,
    serviceId: meta.serviceId,
    dateTime: meta.dateTime,
    partySize: Number(meta.partySize),
    firstName: meta.firstName,
    lastName: meta.lastName || undefined,
    email: meta.email,
    phone: meta.phone || undefined,
    notes: meta.notes || undefined,
    allergies: meta.allergies || undefined,
    occasion: meta.occasion || undefined,
    promoCode: meta.promoCode || undefined,
    dinerUserId: meta.dinerUserId || undefined,
    marketingEmail: meta.marketingEmail === "1",
    marketingPhone: meta.marketingPhone === "1",
    source: "WIDGET" as const,
  };

  let reservation;
  let amountCents = 0;
  if (meta.kind === "widget_deposit") {
    if (session.payment_status !== "paid") return null;
    amountCents = Number(meta.depositAmountCents);
    reservation = await createReservation({
      ...base,
      depositAmountCents: amountCents,
      depositStatus: "PAID",
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId:
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id,
    });
  } else {
    const stripe = getStripe();
    const setupIntentId =
      typeof session.setup_intent === "string" ? session.setup_intent : session.setup_intent?.id;
    if (!setupIntentId) return null;
    const setupIntent = await stripe.setupIntents.retrieve(setupIntentId);
    const paymentMethodId =
      typeof setupIntent.payment_method === "string"
        ? setupIntent.payment_method
        : setupIntent.payment_method?.id;
    if (!paymentMethodId) return null;
    reservation = await createReservation({
      ...base,
      stripeCheckoutSessionId: session.id,
      stripeCustomerId: meta.stripeCustomerId,
      stripePaymentMethodId: paymentMethodId,
    });
  }

  await prisma.paymentEvent.create({
    data: {
      reservationId: reservation.id,
      stripeEventId: session.id,
      type: `checkout.session.completed:${meta.kind}`,
      amountCents,
      status: "PAID",
      rawPayload: JSON.stringify({ sessionId: session.id }),
    },
  });
  return reservation;
}

/**
 * Cobra la penalización no-show a la tarjeta guardada en garantía. Idempotente
 * (no cobra dos veces) y nunca lanza: un fallo de Stripe no debe romper el
 * cambio de estado.
 */
export async function safeChargeNoShowPenalty(reservationId: string) {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: { venue: true },
    });
    if (
      !reservation ||
      reservation.noShowChargeCents ||
      !reservation.stripeCustomerId ||
      !reservation.stripePaymentMethodId
    ) {
      return null;
    }
    const amount = noShowPenaltyCents(reservation.venue.noShowFeeCents, reservation.partySize);
    if (amount <= 0 || !process.env.STRIPE_SECRET_KEY) return null;

    const stripe = getStripe();
    const intent = await stripe.paymentIntents.create({
      amount,
      currency: reservation.venue.currency.toLowerCase(),
      customer: reservation.stripeCustomerId,
      payment_method: reservation.stripePaymentMethodId,
      off_session: true,
      confirm: true,
      description: `Penalización no-show — ${reservation.venue.name}`,
      metadata: { reservationId },
    });
    await prisma.reservation.update({
      where: { id: reservationId },
      data: { noShowChargeCents: amount, stripePaymentIntentId: intent.id },
    });
    await prisma.paymentEvent.create({
      data: {
        reservationId,
        stripeEventId: intent.id,
        type: "no_show_penalty",
        amountCents: amount,
        status: intent.status === "succeeded" ? "PAID" : "PENDING",
        rawPayload: JSON.stringify({ paymentIntentId: intent.id, status: intent.status }),
      },
    });
    return amount;
  } catch (error) {
    console.error("[no-show] No se pudo cobrar la penalización", reservationId, error);
    return null;
  }
}

export async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (
    session.metadata?.kind === "widget_deposit" ||
    session.metadata?.kind === "widget_card"
  ) {
    return handleWidgetGuaranteeCompleted(session);
  }
  if (!session.metadata || session.payment_status !== "paid") {
    return null;
  }

  const meta = session.metadata;
  const existing = await prisma.paymentEvent.findUnique({
    where: { stripeEventId: session.id },
  });
  if (existing) return null;

  const depositAmountCents = Number(meta.depositAmountCents);
  const commissionBps = Number(meta.commissionBps);
  const commissionAmountCents = calculateCommission(depositAmountCents, commissionBps);

  const reservation = await createMarketplaceReservation({
    slug: meta.slug,
    serviceId: meta.serviceId,
    dateTime: meta.dateTime,
    partySize: Number(meta.partySize),
    firstName: meta.firstName,
    lastName: meta.lastName || undefined,
    email: meta.email,
    phone: meta.phone || undefined,
    notes: meta.notes || undefined,
    allergies: meta.allergies || undefined,
    dinerUserId: meta.dinerUserId || undefined,
    marketingEmail: meta.marketingEmail === "1",
    marketingPhone: meta.marketingPhone === "1",
    depositAmountCents,
    depositStatus: "PAID",
    stripeCheckoutSessionId: session.id,
    stripePaymentIntentId:
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id,
    commissionAmountCents,
    promoCode: meta.promoCode || undefined,
  });

  await prisma.paymentEvent.create({
    data: {
      reservationId: reservation.id,
      stripeEventId: session.id,
      type: "checkout.session.completed",
      amountCents: depositAmountCents,
      status: "PAID",
      rawPayload: JSON.stringify({ sessionId: session.id }),
    },
  });

  return reservation;
}
