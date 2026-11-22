import { describe, expect, it } from "vitest";
import { emailFrom } from "./brand";

describe("remitente visible de los emails", () => {
  it("cambia el nombre y conserva la dirección de EMAIL_FROM", () => {
    expect(emailFrom(undefined, "Reservas <reservas@example.com>")).toBe('"Taula Plena" <reservas@example.com>');
    expect(emailFrom("Can Puig · Taula Plena", "reservas@example.com")).toBe(
      '"Can Puig · Taula Plena" <reservas@example.com>',
    );
  });

  it("limpia caracteres peligrosos del nombre visible", () => {
    expect(emailFrom('Bar "Pep" <x>\r\nBcc: a@b.c', "r@example.com")).toBe('"Bar Pep x Bcc: a@b.c" <r@example.com>');
  });

  it("sin EMAIL_FROM devuelve null", () => {
    expect(emailFrom(undefined, "")).toBeNull();
  });
});
