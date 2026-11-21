import { describe, expect, it } from "vitest";
import {
  dismissalKey,
  emailKey,
  findDuplicatePairs,
  jaroWinkler,
  nameSimilarity,
  normalizeName,
  type DuplicateCandidateGuest,
} from "./duplicates";

const g = (
  id: string,
  firstName: string,
  lastName: string | null,
  email: string | null = null,
  phone: string | null = null,
): DuplicateCandidateGuest => ({ id, firstName, lastName, email, phone });

describe("normalización", () => {
  it("quita tildes, mayúsculas y signos", () => {
    expect(normalizeName("  José-María  PÉREZ ")).toBe("jose maria perez");
  });
  it("emailKey ignora puntos y +alias de Gmail", () => {
    expect(emailKey("Ana.Garcia+reservas@GMAIL.com")).toBe("anagarcia@gmail.com");
    expect(emailKey("ana.garcia+x@empresa.es")).toBe("ana.garcia@empresa.es");
    expect(emailKey(null)).toBeNull();
  });
  it("jaroWinkler", () => {
    expect(jaroWinkler("martha", "marhta")).toBeCloseTo(0.961, 2);
    expect(jaroWinkler("", "a")).toBe(0);
    expect(jaroWinkler("abc", "abc")).toBe(1);
  });
  it("nameSimilarity tolera el orden de las palabras", () => {
    expect(nameSimilarity(g("1", "Ana", "García"), g("2", "García", "Ana"))).toBe(1);
  });
});

describe("findDuplicatePairs", () => {
  it("detecta por teléfono normalizado, email y nombre similar", () => {
    const pairs = findDuplicatePairs([
      g("a", "Ana", "García", null, "600 11 22 33"),
      g("b", "Ana", "Garcia", null, "+34600112233"),
      g("c", "Luis", "Pérez", "luis.perez@gmail.com"),
      g("d", "L.", "Perez", "luisperez+1@gmail.com"),
      g("e", "Marta", "Fernández López"),
      g("f", "Marta", "Fernandez Lopez"),
      g("z", "Otro", "Cliente", "otro@x.es", "+34699999999"),
    ]);
    const byKey = new Map(pairs.map((p) => [`${p.a}|${p.b}`, p]));
    expect(byKey.get("a|b")?.reasons).toEqual(["phone", "name"]);
    expect(byKey.get("a|b")?.score).toBe(100);
    expect(byKey.get("c|d")?.reasons).toEqual(["email"]);
    expect(byKey.get("e|f")?.reasons).toEqual(["name"]);
    expect([...byKey.keys()].some((k) => k.includes("z"))).toBe(false);
    // Ordenadas por confianza.
    expect(pairs[0].score).toBeGreaterThanOrEqual(pairs[pairs.length - 1].score);
  });

  it("respeta los descartes y no empareja nombres sin apellido", () => {
    const guests = [g("a", "Ana", null, "ana@x.es"), g("b", "Ana", null, "ana@x.es"), g("c", "Ana", null)];
    expect(findDuplicatePairs(guests).map((p) => `${p.a}|${p.b}`)).toEqual(["a|b"]);
    expect(findDuplicatePairs(guests, new Set([dismissalKey("b", "a")]))).toEqual([]);
  });

  it("ignora grupos enormes con el mismo dato (p. ej. teléfono del local)", () => {
    const names = "abcdefghijklmnopqrstuvwxy".split("");
    const many = names.map((c, i) => g(`g${i}`, c.repeat(3), c.toUpperCase() + "z", null, "+34930000000"));
    expect(findDuplicatePairs(many)).toEqual([]);
  });
});
