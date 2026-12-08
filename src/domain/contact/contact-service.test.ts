import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimit } from "@/lib/rate-limit";
import { CONTACT_RATE_LIMITS, readContactForm, submitContact } from "./contact-service";

const valid = {
  name: "Marta Puig",
  venue: "Can Puig",
  email: "Marta@CanPuig.cat",
  phone: "+34 600 11 22 33",
  message: "Tenim 60 places i volem deixar les plataformes.",
  lang: "ca",
  website: "",
};

let ipCounter = 0;
function ctx(send = vi.fn().mockResolvedValue({ delivered: true })) {
  ipCounter += 1;
  return { ip: `10.0.0.${ipCounter}`, send };
}

describe("formulario de contacto", () => {
  beforeEach(() => {
    resetRateLimit(`contact:email:${valid.email.toLowerCase()}`);
  });

  it("envía un mensaje válido normalizando el email", async () => {
    const c = ctx();
    const res = await submitContact(valid, c);
    expect(res).toEqual({ ok: true, delivered: true });
    expect(c.send).toHaveBeenCalledWith(
      expect.objectContaining({ email: "marta@canpuig.cat", venue: "Can Puig", lang: "ca" }),
    );
  });

  it("el teléfono es opcional", async () => {
    const c = ctx();
    const res = await submitContact({ ...valid, phone: "" }, c);
    expect(res.ok).toBe(true);
  });

  it("devuelve los campos no válidos y no envía nada", async () => {
    const c = ctx();
    const res = await submitContact(
      { ...valid, name: "M", email: "no-es-email", phone: "abc", message: "Hola" },
      c,
    );
    expect(res).toEqual({
      ok: false,
      error: "validation",
      fields: expect.arrayContaining(["name", "email", "phone", "message"]),
    });
    expect(c.send).not.toHaveBeenCalled();
  });

  it("falta el restaurante → error en venue", async () => {
    const res = await submitContact({ ...valid, venue: " " }, ctx());
    expect(res).toMatchObject({ ok: false, fields: ["venue"] });
  });

  it("honeypot relleno: responde OK pero no envía", async () => {
    const c = ctx();
    const res = await submitContact({ ...valid, website: "http://spam.example" }, c);
    expect(res).toEqual({ ok: true, delivered: false });
    expect(c.send).not.toHaveBeenCalled();
  });

  it("limita los envíos por IP", async () => {
    const c = ctx();
    for (let i = 0; i < CONTACT_RATE_LIMITS.perIp.limit; i++) {
      const r = await submitContact({ ...valid, email: `user${i}@example.com` }, c);
      expect(r.ok).toBe(true);
    }
    const blocked = await submitContact({ ...valid, email: "otra@example.com" }, c);
    expect(blocked).toEqual({ ok: false, error: "rate_limited" });
    expect(c.send).toHaveBeenCalledTimes(CONTACT_RATE_LIMITS.perIp.limit);
  });

  it("limita los envíos por email aunque cambie la IP", async () => {
    for (let i = 0; i < CONTACT_RATE_LIMITS.perEmail.limit; i++) {
      expect((await submitContact(valid, ctx())).ok).toBe(true);
    }
    expect(await submitContact(valid, ctx())).toEqual({ ok: false, error: "rate_limited" });
  });

  it("si el envío falla, lo dice", async () => {
    const c = ctx(vi.fn().mockRejectedValue(new Error("resend down")));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await submitContact({ ...valid, email: "fail@example.com" }, c)).toEqual({
      ok: false,
      error: "send_failed",
    });
  });

  it("idioma desconocido → catalán", async () => {
    const c = ctx();
    await submitContact({ ...valid, email: "fr@example.com", lang: "fr" }, c);
    expect(c.send).toHaveBeenCalledWith(expect.objectContaining({ lang: "ca" }));
  });

  it("lee los campos de un FormData", () => {
    const fd = new FormData();
    fd.set("name", "Pep");
    fd.set("website", "x");
    expect(readContactForm(fd)).toMatchObject({ name: "Pep", website: "x", email: "" });
  });
});
