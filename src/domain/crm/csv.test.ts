import { describe, expect, it } from "vitest";
import { detectDelimiter, parseCsv, sanitizeSpreadsheetValue, serializeCsv, UTF8_BOM } from "./csv";

describe("detectDelimiter", () => {
  it("detects semicolon (Excel ES)", () => {
    expect(detectDelimiter("Nombre;Apellidos;Teléfono\nAna;García;600")).toBe(";");
  });
  it("detects comma", () => {
    expect(detectDelimiter("name,email\nAna,a@b.es")).toBe(",");
  });
  it("ignores separators inside quotes", () => {
    expect(detectDelimiter('"a;b;c",x,y\n')).toBe(",");
  });
  it("detects tab", () => {
    expect(detectDelimiter("a\tb\tc")).toBe("\t");
  });
});

describe("parseCsv", () => {
  it("parses simple semicolon CSV with CRLF", () => {
    const { rows, delimiter } = parseCsv("a;b\r\n1;2\r\n");
    expect(delimiter).toBe(";");
    expect(rows).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("strips the UTF-8 BOM", () => {
    const { rows } = parseCsv(`${UTF8_BOM}Nombre;Email\nAna;a@b.es`);
    expect(rows[0][0]).toBe("Nombre");
  });

  it("handles quoted fields with separators, newlines and escaped quotes", () => {
    const text = 'Nombre,Notas\n"García, Ana","Dijo ""hola""\nsegunda línea"\n';
    const { rows } = parseCsv(text);
    expect(rows).toEqual([
      ["Nombre", "Notas"],
      ["García, Ana", 'Dijo "hola"\nsegunda línea'],
    ]);
  });

  it("keeps empty fields and trailing empty column", () => {
    const { rows } = parseCsv("a;b;c\n1;;\n");
    expect(rows[1]).toEqual(["1", "", ""]);
  });

  it("skips blank lines and handles missing final newline", () => {
    const { rows } = parseCsv("a,b\n\n1,2");
    expect(rows).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("supports lone CR line endings", () => {
    expect(parseCsv("a;b\r1;2").rows).toHaveLength(2);
  });

  it("respects an explicit delimiter", () => {
    expect(parseCsv("a;b,c", ",").rows[0]).toEqual(["a;b", "c"]);
  });
});

describe("serializeCsv", () => {
  it("adds BOM, uses ; and CRLF by default", () => {
    const out = serializeCsv([
      ["Nombre", "Notas"],
      ["Ana", "x"],
    ]);
    expect(out).toBe(`${UTF8_BOM}Nombre;Notas\r\nAna;x\r\n`);
  });

  it("quotes values with separator, quotes or newlines", () => {
    const out = serializeCsv([["a;b", 'di "hola"', "l1\nl2"]], { bom: false });
    expect(out).toBe('"a;b";"di ""hola""";"l1\nl2"\r\n');
  });

  it("renders null/undefined as empty and numbers as text", () => {
    expect(serializeCsv([[null, undefined, 3]], { bom: false })).toBe(";;3\r\n");
  });

  it("round-trips through the parser", () => {
    const data = [
      ["Nombre", "Notas", "Teléfono"],
      ["José; Luis", 'Comillas "dobles"\ny salto', "+34 600 111 222"],
    ];
    const parsed = parseCsv(serializeCsv(data));
    expect(parsed.rows).toEqual(data);
  });
});

describe("sanitizeSpreadsheetValue", () => {
  it("neutralizes formulas", () => {
    expect(sanitizeSpreadsheetValue("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(sanitizeSpreadsheetValue("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(sanitizeSpreadsheetValue("-cmd")).toBe("'-cmd");
  });
  it("keeps phone numbers intact", () => {
    expect(sanitizeSpreadsheetValue("+34 600 111 222")).toBe("+34 600 111 222");
    expect(sanitizeSpreadsheetValue("-5")).toBe("-5");
  });
});
