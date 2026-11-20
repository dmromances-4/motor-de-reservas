import { describe, expect, it } from "vitest";
import { applyMapping, guessColumnMapping, planImport, type ImportRecord } from "./guest-import";
import {
  normalizeEmail,
  normalizePhone,
  parseBooleanCell,
  splitTagCell,
} from "./guest-normalize";
import { parseCsv } from "./csv";

describe("normalización", () => {
  it("normaliza emails", () => {
    expect(normalizeEmail("  Ana@Example.COM ")).toBe("ana@example.com");
    expect(normalizeEmail("")).toBeNull();
  });

  it("normaliza teléfonos españoles y con prefijo", () => {
    expect(normalizePhone("600 11 22 33")).toBe("+34600112233");
    expect(normalizePhone("+34 600-11-22-33")).toBe("+34600112233");
    expect(normalizePhone("0034600112233")).toBe("+34600112233");
    expect(normalizePhone("34600112233")).toBe("+34600112233");
    expect(normalizePhone("(+44) 7700 900123")).toBe("+447700900123");
    expect(normalizePhone("123")).toBeNull();
  });

  it("interpreta celdas de consentimiento", () => {
    expect(parseBooleanCell("Sí")).toBe(true);
    expect(parseBooleanCell("x")).toBe(true);
    expect(parseBooleanCell("NO")).toBe(false);
    expect(parseBooleanCell("")).toBeNull();
    expect(parseBooleanCell("quizá")).toBeNull();
  });

  it("divide etiquetas y elimina duplicados", () => {
    expect(splitTagCell("VIP, empresa | vip ;  Habitual ")).toEqual(["VIP", "empresa", "Habitual"]);
  });
});

describe("guessColumnMapping", () => {
  it("reconoce cabeceras de Maibuk y variantes", () => {
    expect(
      guessColumnMapping([
        "Nombre",
        "Apellidos",
        "Teléfono",
        "Email",
        "Empresa",
        "Comunicaciones",
        "Reservas",
        "Etiquetas",
        "Notas",
      ]),
    ).toEqual([
      "firstName",
      "lastName",
      "phone",
      "email",
      "company",
      "consent",
      null,
      "tags",
      "notes",
    ]);
  });

  it("no asigna dos columnas al mismo campo", () => {
    expect(guessColumnMapping(["email", "correo"])).toEqual(["email", null]);
  });

  it("ignora mayúsculas, tildes y guiones bajos", () => {
    expect(guessColumnMapping(["TELEFONO", "first_name", "E-mail"])).toEqual([
      "phone",
      "firstName",
      "email",
    ]);
  });
});

describe("applyMapping", () => {
  it("convierte filas en registros con número de línea", () => {
    const { rows } = parseCsv("Nombre;Email;Comunicaciones;Etiquetas\nAna;ANA@x.es;sí;vip, empresa\n");
    const recs = applyMapping(rows, ["firstName", "email", "consent", "tags"]);
    expect(recs).toEqual([
      {
        line: 2,
        firstName: "Ana",
        email: "ANA@x.es",
        consent: true,
        tags: ["vip", "empresa"],
      },
    ]);
  });
});

describe("planImport (deduplicación)", () => {
  const existing = [
    { id: "g1", email: "Ana@Example.com", phone: null },
    { id: "g2", email: null, phone: "600 11 22 33" },
  ];

  it("actualiza por email normalizado y por teléfono normalizado", () => {
    const recs: ImportRecord[] = [
      { line: 2, firstName: "Ana", email: "ana@example.com " },
      { line: 3, firstName: "Luis", phone: "+34600112233" },
    ];
    const plan = planImport(recs, existing);
    expect(plan.entries.map((e) => (e.action === "update" ? e.guestId : e.action))).toEqual([
      "g1",
      "g2",
    ]);
    expect(plan.summary).toEqual({ create: 0, update: 2, error: 0, mergedInFile: 0 });
  });

  it("prioriza el email sobre el teléfono", () => {
    const plan = planImport(
      [{ line: 2, firstName: "X", email: "ana@example.com", phone: "600112233" }],
      existing,
    );
    expect(plan.entries[0]).toMatchObject({ action: "update", guestId: "g1" });
  });

  it("crea los nuevos y fusiona duplicados dentro del fichero", () => {
    const recs: ImportRecord[] = [
      { line: 2, firstName: "Eva", email: "eva@x.es", tags: ["vip"] },
      { line: 3, firstName: "Eva", lastName: "Gil", phone: "611000000", email: "EVA@x.es", tags: ["VIP", "empresa"] },
      { line: 4, firstName: "Eva G.", phone: "+34 611 000 000" },
    ];
    const plan = planImport(recs, existing);
    expect(plan.summary).toEqual({ create: 1, update: 0, error: 0, mergedInFile: 2 });
    const created = plan.entries[0];
    expect(created.action).toBe("create");
    if (created.action === "create") {
      expect(created.record).toMatchObject({
        firstName: "Eva G.",
        lastName: "Gil",
        emailNormalized: "eva@x.es",
        phoneNormalized: "+34611000000",
        tags: ["vip", "empresa"],
      });
    }
  });

  it("reporta errores de validación por fila", () => {
    const plan = planImport(
      [
        { line: 2, firstName: "Mal", email: "no-es-email" },
        { line: 3, firstName: "Tel", phone: "12" },
        { line: 4 },
        { line: 5, email: "solo@email.es" },
      ],
      [],
    );
    expect(plan.entries.slice(0, 3)).toEqual([
      { action: "error", line: 2, message: "Email no válido: no-es-email" },
      { action: "error", line: 3, message: "Teléfono no válido: 12" },
      { action: "error", line: 4, message: "Fila sin nombre, email ni teléfono" },
    ]);
    expect(plan.entries[3]).toMatchObject({
      action: "create",
      record: { firstName: "solo" },
    });
    expect(plan.summary).toMatchObject({ create: 1, error: 3 });
  });
});
