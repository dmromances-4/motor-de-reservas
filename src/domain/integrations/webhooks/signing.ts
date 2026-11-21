import { createHmac, randomBytes, timingSafeEqual } from "crypto";

/**
 * Firma de los webhooks salientes.
 *
 *   X-Signature: t=<unix>,v1=<hex(HMAC_SHA256(secret, "<t>.<body>"))>
 *
 * El receptor recalcula el HMAC con el cuerpo en bruto y rechaza firmas con un
 * timestamp a más de `toleranceSeconds` (5 min) para evitar reenvíos (replay).
 */
export const SIGNATURE_HEADER = "X-Signature";
export const DEFAULT_TOLERANCE_SECONDS = 300;

export function generateWebhookSecret(): string {
  return `whsec_${randomBytes(24).toString("base64url")}`;
}

export function computeSignature(secret: string, timestamp: number, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`, "utf8").digest("hex");
}

export function signPayload(
  secret: string,
  body: string,
  timestamp: number = Math.floor(Date.now() / 1000),
): { header: string; timestamp: number } {
  return { header: `t=${timestamp},v1=${computeSignature(secret, timestamp, body)}`, timestamp };
}

export function parseSignatureHeader(
  header: string | null | undefined,
): { timestamp: number; signatures: string[] } | null {
  if (!header) return null;
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.trim().split("=", 2);
    if (k === "t" && v && /^\d+$/.test(v)) timestamp = Number(v);
    if (k === "v1" && v) signatures.push(v);
  }
  if (timestamp == null || signatures.length === 0) return null;
  return { timestamp, signatures };
}

export type VerifyResult =
  | { ok: true; timestamp: number }
  | { ok: false; reason: "malformed" | "timestamp_out_of_tolerance" | "signature_mismatch" };

export function verifySignature(
  secret: string,
  body: string,
  header: string | null | undefined,
  opts: { toleranceSeconds?: number; now?: number } = {},
): VerifyResult {
  const parsed = parseSignatureHeader(header);
  if (!parsed) return { ok: false, reason: "malformed" };
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const tolerance = opts.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  if (Math.abs(now - parsed.timestamp) > tolerance) {
    return { ok: false, reason: "timestamp_out_of_tolerance" };
  }
  const expected = Buffer.from(computeSignature(secret, parsed.timestamp, body), "utf8");
  const match = parsed.signatures.some((sig) => {
    const given = Buffer.from(sig, "utf8");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  return match ? { ok: true, timestamp: parsed.timestamp } : { ok: false, reason: "signature_mismatch" };
}
