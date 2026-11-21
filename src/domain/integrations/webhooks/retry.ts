/**
 * Reintentos con backoff exponencial: 1 min, 2, 4, 8, 16, 32 min, 1 h 4 min…
 * con tope de 6 h por espera y ±20 % de jitter. Tras MAX_ATTEMPTS intentos la
 * entrega queda FAILED (se puede reenviar a mano desde el panel).
 */
export const MAX_ATTEMPTS = 10;
const BASE_DELAY_MS = 60_000;
const MAX_DELAY_MS = 6 * 3_600_000;

/** Espera antes del intento nº `attempt + 1`, tras haber fallado `attempt` veces. */
export function backoffDelayMs(attempt: number, random: () => number = Math.random): number {
  const exp = Math.min(BASE_DELAY_MS * 2 ** Math.max(0, attempt - 1), MAX_DELAY_MS);
  const jitter = 1 + (random() * 0.4 - 0.2);
  return Math.round(exp * jitter);
}

export function nextAttemptAt(
  attempt: number,
  now: Date = new Date(),
  random: () => number = Math.random,
): Date | null {
  if (attempt >= MAX_ATTEMPTS) return null;
  return new Date(now.getTime() + backoffDelayMs(attempt, random));
}

/** 2xx = éxito. 410 Gone = el receptor pide no reintentar. */
export function classifyResponse(status: number | null): "success" | "retry" | "gone" {
  if (status != null && status >= 200 && status < 300) return "success";
  if (status === 410) return "gone";
  return "retry";
}

/** Tras tantos fallos seguidos sin ningún éxito se desactiva el endpoint. */
export const DISABLE_AFTER_CONSECUTIVE_FAILURES = 50;
