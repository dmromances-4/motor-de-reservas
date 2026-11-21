/**
 * Política de garantía de reservas online (puro, sin Stripe). La aplica el
 * widget antes de pedir datos de pago y `reservations/service.ts` para
 * rechazar reservas que deberían llevar garantía y no la traen.
 */

export const GUARANTEE_MODES = ["NONE", "CARD", "DEPOSIT"] as const;
export type GuaranteeMode = (typeof GUARANTEE_MODES)[number];

export type GuaranteePolicy = {
  guaranteeMode: string;
  depositPerPersonCents: number;
  /** null = aplica a todos los tamaños de grupo. */
  guaranteeMinPartySize: number | null;
  /** Fechas YYYY-MM-DD en las que se exige siempre. */
  guaranteeDates: string[];
  noShowFeeCents: number;
};

export type GuaranteeRequirement =
  | { required: false }
  | { required: true; mode: "CARD"; noShowFeeCents: number }
  | {
      required: true;
      mode: "DEPOSIT";
      amountCents: number;
      perPersonCents: number;
    };

export function isGuaranteeMode(value: string): value is GuaranteeMode {
  return (GUARANTEE_MODES as readonly string[]).includes(value);
}

/**
 * ¿Esta reserva necesita garantía? Sin condiciones (ni tamaño mínimo ni
 * fechas) aplica a todas; con condiciones, basta con cumplir una.
 */
export function resolveGuarantee(
  policy: GuaranteePolicy,
  partySize: number,
  date: string,
): GuaranteeRequirement {
  const mode = isGuaranteeMode(policy.guaranteeMode) ? policy.guaranteeMode : "NONE";
  if (mode === "NONE") return { required: false };
  if (mode === "DEPOSIT" && policy.depositPerPersonCents <= 0) return { required: false };

  const hasConditions =
    policy.guaranteeMinPartySize != null || policy.guaranteeDates.length > 0;
  const applies =
    !hasConditions ||
    (policy.guaranteeMinPartySize != null && partySize >= policy.guaranteeMinPartySize) ||
    policy.guaranteeDates.includes(date);

  if (!applies) return { required: false };

  if (mode === "CARD") {
    return { required: true, mode, noShowFeeCents: policy.noShowFeeCents };
  }
  return {
    required: true,
    mode,
    perPersonCents: policy.depositPerPersonCents,
    amountCents: policy.depositPerPersonCents * partySize,
  };
}

/** Importe de la penalización no-show (por persona × comensales). */
export function noShowPenaltyCents(noShowFeeCents: number, partySize: number): number {
  if (noShowFeeCents <= 0 || partySize <= 0) return 0;
  return noShowFeeCents * partySize;
}

/** ¿Se puede cancelar sin penalización? (cancelación con `hours` de antelación). */
export function isFreeCancellation(
  reservationStart: Date,
  cancellationHours: number,
  now: Date = new Date(),
): boolean {
  return reservationStart.getTime() - now.getTime() >= cancellationHours * 3600 * 1000;
}

export function formatCents(cents: number, currency = "EUR", locale = "es-ES"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}
