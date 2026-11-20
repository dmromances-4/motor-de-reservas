/**
 * Parser y serializador CSV sin dependencias (RFC 4180 tolerante).
 *
 * - Detecta separador `;` o `,` (también tabulador) mirando la primera línea
 *   fuera de comillas. Excel en español exporta con `;`.
 * - Soporta campos entre comillas con separadores, saltos de línea y comillas
 *   escapadas (`""`).
 * - Elimina el BOM UTF-8 inicial y acepta finales de línea CRLF, LF o CR.
 */

export type CsvDelimiter = "," | ";" | "\t";

export const UTF8_BOM = "﻿";

export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Cuenta separadores candidatos en la primera línea lógica (fuera de comillas). */
export function detectDelimiter(text: string): CsvDelimiter {
  const counts: Record<CsvDelimiter, number> = { ",": 0, ";": 0, "\t": 0 };
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i++;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && (ch === "\n" || ch === "\r")) break;
    if (!inQuotes && (ch === "," || ch === ";" || ch === "\t")) counts[ch]++;
  }
  if (counts[";"] === 0 && counts[","] === 0 && counts["\t"] > 0) return "\t";
  return counts[";"] >= counts[","] && counts[";"] > 0 ? ";" : ",";
}

export type ParsedCsv = {
  delimiter: CsvDelimiter;
  rows: string[][];
};

export function parseCsv(input: string, delimiter?: CsvDelimiter): ParsedCsv {
  const text = stripBom(input);
  const sep = delimiter ?? detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let fieldStarted = false;

  const pushField = () => {
    row.push(field);
    field = "";
    fieldStarted = false;
  };
  const pushRow = () => {
    pushField();
    // Ignora líneas completamente vacías.
    if (!(row.length === 1 && row[0] === "")) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && !fieldStarted) {
      inQuotes = true;
      fieldStarted = true;
      continue;
    }
    if (ch === sep) {
      pushField();
      continue;
    }
    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      pushRow();
      continue;
    }
    field += ch;
    fieldStarted = true;
  }
  if (field !== "" || fieldStarted || row.length > 0) pushRow();

  return { delimiter: sep, rows };
}

const PHONE_LIKE = /^\+?[\d\s().-]+$/;

/**
 * Neutraliza la inyección de fórmulas en hojas de cálculo (=, +, -, @)
 * salvo en valores que son claramente teléfonos o números.
 */
export function sanitizeSpreadsheetValue(value: string): string {
  if (!value) return value;
  const first = value[0];
  if (first === "=" || first === "@" || first === "\t" || first === "\r") {
    return `'${value}`;
  }
  if ((first === "+" || first === "-") && !PHONE_LIKE.test(value)) {
    return `'${value}`;
  }
  return value;
}

function escapeField(value: string, delimiter: CsvDelimiter): string {
  const safe = sanitizeSpreadsheetValue(value);
  if (
    safe.includes('"') ||
    safe.includes(delimiter) ||
    safe.includes("\n") ||
    safe.includes("\r")
  ) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export type SerializeOptions = {
  delimiter?: CsvDelimiter;
  /** Antepone BOM UTF-8 para que Excel detecte la codificación. */
  bom?: boolean;
};

export function serializeCsv(
  rows: Array<Array<string | number | null | undefined>>,
  { delimiter = ";", bom = true }: SerializeOptions = {},
): string {
  const body = rows
    .map((r) =>
      r.map((v) => escapeField(v == null ? "" : String(v), delimiter)).join(delimiter),
    )
    .join("\r\n");
  return (bom ? UTF8_BOM : "") + body + "\r\n";
}
