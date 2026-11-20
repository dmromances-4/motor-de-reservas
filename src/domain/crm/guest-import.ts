/**
 * Importación de clientes desde CSV: mapeo de columnas, validación y
 * plan de deduplicación (por email y teléfono normalizados). Todo puro y
 * testeable; la persistencia vive en la server action.
 */
import {
  isValidEmail,
  normalizeEmail,
  normalizePhone,
  parseBooleanCell,
  splitTagCell,
} from "./guest-normalize";

export const IMPORT_FIELDS = [
  "firstName",
  "lastName",
  "phone",
  "email",
  "company",
  "consent",
  "tags",
  "notes",
  "allergies",
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

export const IMPORT_FIELD_LABELS: Record<ImportField, string> = {
  firstName: "Nombre",
  lastName: "Apellidos",
  phone: "Teléfono",
  email: "Email",
  company: "Empresa",
  consent: "Comunicaciones (consentimiento)",
  tags: "Etiquetas",
  notes: "Notas",
  allergies: "Alergias",
};

/** Columna CSV (índice) -> campo; null = ignorar. */
export type ColumnMapping = Array<ImportField | null>;

export const MAX_IMPORT_ROWS = 5000;

const HEADER_SYNONYMS: Record<ImportField, string[]> = {
  firstName: ["nombre", "name", "first name", "firstname", "nombre cliente"],
  lastName: ["apellidos", "apellido", "last name", "lastname", "surname"],
  phone: ["telefono", "teléfono", "tel", "movil", "móvil", "phone", "mobile", "telefono movil"],
  email: ["email", "e-mail", "correo", "correo electronico", "correo electrónico", "mail"],
  company: ["empresa", "company", "compañia", "compañía", "organizacion", "organización"],
  consent: [
    "comunicaciones",
    "consentimiento",
    "marketing",
    "acepta comunicaciones",
    "newsletter",
    "consent",
    "rgpd",
  ],
  tags: ["etiquetas", "etiqueta", "tags", "tag"],
  notes: ["notas", "nota", "notes", "observaciones", "comentarios"],
  allergies: ["alergias", "alergia", "allergies", "intolerancias"],
};

function headerKey(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ");
}

function stripAccents(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Propone un mapeo a partir de las cabeceras; cada campo se asigna una sola vez. */
export function guessColumnMapping(headers: string[]): ColumnMapping {
  const used = new Set<ImportField>();
  return headers.map((h) => {
    const key = stripAccents(headerKey(h));
    for (const field of IMPORT_FIELDS) {
      if (used.has(field)) continue;
      if (HEADER_SYNONYMS[field].some((syn) => stripAccents(headerKey(syn)) === key)) {
        used.add(field);
        return field;
      }
    }
    return null;
  });
}

export type ImportRecord = {
  /** Número de fila en el fichero (1 = cabecera), para mensajes de error. */
  line: number;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  company?: string;
  consent?: boolean | null;
  tags?: string[];
  notes?: string;
  allergies?: string;
};

export function applyMapping(
  rows: string[][],
  mapping: ColumnMapping,
  { hasHeader = true }: { hasHeader?: boolean } = {},
): ImportRecord[] {
  const data = hasHeader ? rows.slice(1) : rows;
  const offset = hasHeader ? 2 : 1;
  return data.map((row, i) => {
    const rec: ImportRecord = { line: i + offset };
    mapping.forEach((field, col) => {
      if (!field) return;
      const value = (row[col] ?? "").trim();
      if (!value) return;
      switch (field) {
        case "consent":
          rec.consent = parseBooleanCell(value);
          break;
        case "tags":
          rec.tags = [...(rec.tags ?? []), ...splitTagCell(value)];
          break;
        default:
          rec[field] = value.slice(0, field === "notes" ? 2000 : 200);
      }
    });
    return rec;
  });
}

export type ExistingGuestKey = {
  id: string;
  email: string | null;
  phone: string | null;
};

export type PlannedRecord = ImportRecord & {
  emailNormalized: string | null;
  phoneNormalized: string | null;
};

export type ImportPlanEntry =
  | { action: "create"; key: string; record: PlannedRecord }
  | { action: "update"; guestId: string; record: PlannedRecord }
  | { action: "error"; line: number; message: string };

export type ImportPlan = {
  entries: ImportPlanEntry[];
  summary: { create: number; update: number; error: number; mergedInFile: number };
};

/**
 * Valida y deduplica. Busca coincidencias primero por email y luego por
 * teléfono, contra los clientes existentes y contra filas anteriores del
 * propio fichero (las filas duplicadas se fusionan en un único alta).
 */
export function planImport(
  records: ImportRecord[],
  existing: ExistingGuestKey[],
  defaultCountryCode = "34",
): ImportPlan {
  const byEmail = new Map<string, string>();
  const byPhone = new Map<string, string>();
  for (const g of existing) {
    const e = normalizeEmail(g.email);
    const p = normalizePhone(g.phone, defaultCountryCode);
    if (e && !byEmail.has(e)) byEmail.set(e, g.id);
    if (p && !byPhone.has(p)) byPhone.set(p, g.id);
  }

  const entries: ImportPlanEntry[] = [];
  const pendingCreates = new Map<string, { action: "create"; key: string; record: PlannedRecord }>();
  let mergedInFile = 0;
  let newCounter = 0;

  for (const rec of records) {
    const emailNormalized = normalizeEmail(rec.email);
    if (emailNormalized && !isValidEmail(emailNormalized)) {
      entries.push({ action: "error", line: rec.line, message: `Email no válido: ${rec.email}` });
      continue;
    }
    const phoneNormalized = rec.phone ? normalizePhone(rec.phone, defaultCountryCode) : null;
    if (rec.phone && !phoneNormalized) {
      entries.push({ action: "error", line: rec.line, message: `Teléfono no válido: ${rec.phone}` });
      continue;
    }
    if (!emailNormalized && !phoneNormalized && !rec.firstName && !rec.lastName) {
      entries.push({ action: "error", line: rec.line, message: "Fila sin nombre, email ni teléfono" });
      continue;
    }

    const planned: PlannedRecord = { ...rec, emailNormalized, phoneNormalized };
    const match =
      (emailNormalized && byEmail.get(emailNormalized)) ||
      (phoneNormalized && byPhone.get(phoneNormalized)) ||
      null;

    if (match && match.startsWith("new:")) {
      const target = pendingCreates.get(match)!;
      target.record = mergeRecords(target.record, planned);
      if (emailNormalized && !byEmail.has(emailNormalized)) byEmail.set(emailNormalized, match);
      if (phoneNormalized && !byPhone.has(phoneNormalized)) byPhone.set(phoneNormalized, match);
      mergedInFile++;
      continue;
    }

    if (match) {
      entries.push({ action: "update", guestId: match, record: planned });
      continue;
    }

    if (!rec.firstName && !rec.lastName) {
      // Sin nombre: se usa la parte local del email o "Cliente" para no perder el contacto.
      planned.firstName = emailNormalized ? emailNormalized.split("@")[0] : "Cliente";
    }
    const key = `new:${newCounter++}`;
    const entry = { action: "create" as const, key, record: planned };
    pendingCreates.set(key, entry);
    entries.push(entry);
    if (emailNormalized) byEmail.set(emailNormalized, key);
    if (phoneNormalized) byPhone.set(phoneNormalized, key);
  }

  const summary = { create: 0, update: 0, error: 0, mergedInFile };
  for (const e of entries) summary[e.action]++;
  return { entries, summary };
}

/** Fusiona dos filas: los valores no vacíos de la posterior prevalecen; etiquetas se unen. */
export function mergeRecords(a: PlannedRecord, b: PlannedRecord): PlannedRecord {
  const tags = [...(a.tags ?? [])];
  for (const t of b.tags ?? []) {
    if (!tags.some((x) => x.toLowerCase() === t.toLowerCase())) tags.push(t);
  }
  return {
    line: a.line,
    firstName: b.firstName ?? a.firstName,
    lastName: b.lastName ?? a.lastName,
    phone: b.phone ?? a.phone,
    email: b.email ?? a.email,
    company: b.company ?? a.company,
    consent: b.consent ?? a.consent,
    tags: tags.length ? tags : undefined,
    notes: b.notes ?? a.notes,
    allergies: b.allergies ?? a.allergies,
    emailNormalized: b.emailNormalized ?? a.emailNormalized,
    phoneNormalized: b.phoneNormalized ?? a.phoneNormalized,
  };
}

/** Claves normalizadas a consultar en BD para la vista previa. */
export function collectLookupKeys(records: ImportRecord[], defaultCountryCode = "34") {
  const emails = new Set<string>();
  const phones = new Set<string>();
  for (const r of records) {
    const e = normalizeEmail(r.email);
    const p = normalizePhone(r.phone, defaultCountryCode);
    if (e) emails.add(e);
    if (p) phones.add(p);
  }
  return { emails: [...emails], phones: [...phones] };
}
