import { describe, expect, it } from "vitest";
import { EMAIL_TEMPLATE_DEFAULTS, TEMPLATE_TYPES } from "./catalog";
import { absoluteUrl, buildTemplateVars, renderReservationEmail } from "./render";

const venue = {
  name: "La Trattoria",
  primaryColor: "#aa0000",
  address: "Calle Mayor 1",
  phone: "910000000",
};

const vars = buildTemplateVars({
  firstName: "Lucía",
  lastName: "Martín",
  dateTime: new Date("2026-12-12T20:30:00.000Z"),
  partySize: 4,
  serviceName: "Cena",
  confirmationCode: "ABC123",
  venue,
  timezone: "Europe/Madrid",
  links: {
    manage: "https://app.test/r/tok",
    cancel: "https://app.test/r/tok?accion=cancelar",
    reconfirm: "https://app.test/r/tok?accion=reconfirmar",
  },
});

describe("buildTemplateVars", () => {
  it("formatea fecha y hora en la zona del local", () => {
    expect(vars.hora).toBe("21:30");
    expect(vars.fecha).toContain("12 de diciembre de 2026");
    expect(vars.personas).toBe("4");
    expect(vars.local).toBe("La Trattoria");
  });
});

describe("renderReservationEmail", () => {
  it("usa los textos por defecto y sustituye variables", () => {
    const email = renderReservationEmail({
      type: "CONFIRMATION",
      vars,
      venue,
      baseUrl: "https://app.test",
    });
    expect(email.subject).toBe("Tu reserva en La Trattoria está confirmada");
    expect(email.html).toContain("Hola Lucía");
    expect(email.html).toContain("<strong>Personas:</strong> 4");
    expect(email.html).toContain('href="https://app.test/r/tok"');
    expect(email.html).not.toContain("{{");
    expect(email.text).toContain("Gestionar mi reserva: https://app.test/r/tok");
  });

  it("todas las plantillas por defecto renderizan sin variables sin resolver", () => {
    for (const type of TEMPLATE_TYPES) {
      const email = renderReservationEmail({ type, vars, venue, baseUrl: "https://app.test" });
      expect(email.subject, type).not.toContain("{{");
      expect(email.html, type).not.toContain("{{");
      expect(email.subject.length, type).toBeGreaterThan(5);
    }
  });

  it("el recordatorio de reconfirmación incluye enlaces de reconfirmar y cancelar", () => {
    const email = renderReservationEmail({
      type: "RECONFIRMATION_REQUEST",
      vars,
      venue,
      baseUrl: "https://app.test",
    });
    expect(email.html).toContain('href="https://app.test/r/tok?accion=reconfirmar"');
    expect(email.html).toContain('href="https://app.test/r/tok?accion=cancelar"');
  });

  it("aplica la plantilla personalizada del local e imagen a ancho completo", () => {
    const email = renderReservationEmail({
      type: "NO_SHOW",
      template: {
        subject: "¡{{nombre}}, te echamos de menos!",
        body: "Vuelve pronto a {{local}}",
        imageUrl: "/api/uploads/venue1/foto.png",
      },
      vars,
      venue,
      baseUrl: "https://app.test/",
    });
    expect(email.subject).toBe("¡Lucía, te echamos de menos!");
    expect(email.html).toContain("Vuelve pronto a La Trattoria");
    expect(email.html).toContain('src="https://app.test/api/uploads/venue1/foto.png"');
    expect(email.html).toContain("width:100%");
    expect(email.html).not.toContain(EMAIL_TEMPLATE_DEFAULTS.NO_SHOW.subject.slice(0, 12));
  });

  it("escapa HTML del texto y de las variables", () => {
    const email = renderReservationEmail({
      type: "CONFIRMATION",
      template: { body: "<script>x</script> {{nombre}}" },
      vars: { ...vars, nombre: '<img src=x onerror="a">' },
      venue: { ...venue, primaryColor: "red;background:url(x)" },
      baseUrl: "https://app.test",
    });
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).not.toContain("url(x)");
  });

  it("no convierte enlaces que no sean http(s)", () => {
    const email = renderReservationEmail({
      type: "CONFIRMATION",
      template: { body: "[clic](javascript:alert(1))" },
      vars,
      venue,
      baseUrl: "https://app.test",
    });
    expect(email.html).not.toContain('href="javascript');
  });
});

describe("absoluteUrl", () => {
  it("respeta URLs absolutas y une relativas con la base", () => {
    expect(absoluteUrl("https://cdn.x/a.png", "https://app.test")).toBe("https://cdn.x/a.png");
    expect(absoluteUrl("/api/uploads/a/b.png", "https://app.test/")).toBe(
      "https://app.test/api/uploads/a/b.png",
    );
  });
});
