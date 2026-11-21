import { describe, expect, it } from "vitest";
import { generateToken, hashToken, normalizeEmail, safeCallbackPath, signPayload, verifyPayload } from "./tokens";
import { createOAuthIntent, readOAuthIntent } from "./oauth-intent";
import { isPasswordAcceptable, passwordPolicyError, passwordRequirements, passwordStrength } from "./password-policy";

process.env.AUTH_SECRET = "test-secret-tokens-0123456789";

describe("tokens", () => {
  it("genera tokens aleatorios aptos para URL y guarda solo su hash", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).toBe(hashToken(a));
  });

  it("normaliza emails", () => {
    expect(normalizeEmail("  Ana@Example.COM ")).toBe("ana@example.com");
  });

  it("firma y verifica payloads; rechaza otra finalidad o manipulación", () => {
    const signed = signPayload({ a: 1 }, "x");
    expect(verifyPayload(signed, "x")).toEqual({ a: 1 });
    expect(verifyPayload(signed, "y")).toBeNull();
    expect(verifyPayload(`${signed}x`, "x")).toBeNull();
    expect(verifyPayload(undefined, "x")).toBeNull();
  });

  it("solo acepta rutas internas como destino", () => {
    expect(safeCallbackPath("/dashboard?x=1", "/f")).toBe("/dashboard?x=1");
    expect(safeCallbackPath("//evil.com", "/f")).toBe("/f");
    expect(safeCallbackPath("/\\evil.com", "/f")).toBe("/f");
    expect(safeCallbackPath("https://evil.com", "/f")).toBe("/f");
    expect(safeCallbackPath(42, "/f")).toBe("/f");
  });
});

describe("intención OAuth", () => {
  it("ida y vuelta con destino saneado por zona", () => {
    const cookie = createOAuthIntent({ zone: "diner", callbackUrl: "https://evil.com" });
    expect(readOAuthIntent(cookie)).toMatchObject({ zone: "diner", callbackUrl: "/account" });
    expect(readOAuthIntent(createOAuthIntent({ zone: "staff" }))).toMatchObject({ callbackUrl: "/dashboard" });
  });

  it("caduca a los 10 minutos", () => {
    const cookie = createOAuthIntent({ zone: "staff" }, 0);
    expect(readOAuthIntent(cookie, 9 * 60_000)).not.toBeNull();
    expect(readOAuthIntent(cookie, 11 * 60_000)).toBeNull();
  });
});

describe("política de contraseñas", () => {
  it("exige longitud, letra, número y que no sea habitual", () => {
    expect(passwordPolicyError("corta1")).toMatch(/entre 8/);
    expect(passwordPolicyError("12345678x")).toBeNull();
    expect(passwordPolicyError("soloLetras")).toMatch(/número/);
    expect(passwordPolicyError("123456789")).toMatch(/letra/);
    expect(passwordPolicyError("Password123")).toMatch(/habitual/);
    expect(passwordPolicyError("x".repeat(130) + "1")).toMatch(/entre 8/);
    expect(isPasswordAcceptable("Mesa-para-4")).toBe(true);
  });

  it("los requisitos de la UI coinciden con la validación", () => {
    for (const pw of ["", "abc", "abcdefgh", "abcdefg1", "Password1"]) {
      expect(passwordRequirements(pw).every((r) => r.met)).toBe(passwordPolicyError(pw) === null);
    }
  });

  it("el medidor sube con longitud y variedad", () => {
    expect(passwordStrength("").score).toBe(0);
    expect(passwordStrength("abc").score).toBe(1);
    expect(passwordStrength("abcdefg1").score).toBe(2);
    expect(passwordStrength("Abcdefgh12").score).toBe(3);
    expect(passwordStrength("Mesa para 4, terraza!").score).toBe(4);
  });
});
