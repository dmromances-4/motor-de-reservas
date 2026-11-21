import { normalizeEmail, normalizePhone } from "./guest-normalize";

/**
 * Detección de clientes duplicados dentro de un local.
 *
 * Señales (de más a menos fuertes):
 * - mismo teléfono normalizado (E.164),
 * - mismo email normalizado (o mismo buzón de Gmail ignorando puntos y "+alias"),
 * - nombre completo muy similar (Jaro-Winkler sobre nombre sin tildes).
 *
 * Para no comparar todos con todos, la similitud de nombre solo se evalúa
 * dentro de bloques por inicial de nombre + inicial de apellido.
 */

export type DuplicateCandidateGuest = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
};

export type DuplicateReason = "phone" | "email" | "name";

export const DUPLICATE_REASON_LABELS: Record<DuplicateReason, string> = {
  phone: "Mismo teléfono",
  email: "Mismo email",
  name: "Nombre similar",
};

export type DuplicatePair = {
  /** Ids ordenados (a < b) para que la pareja sea estable. */
  a: string;
  b: string;
  reasons: DuplicateReason[];
  /** 0–100: confianza de que sean la misma persona. */
  score: number;
  nameSimilarity: number;
};

export function normalizeName(raw: string | null | undefined): string {
  return (raw ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function fullName(g: { firstName: string; lastName: string | null }): string {
  return normalizeName(`${g.firstName} ${g.lastName ?? ""}`);
}

/** Clave de email comparable: Gmail ignora puntos y "+alias" en la parte local. */
export function emailKey(raw: string | null | undefined): string | null {
  const e = normalizeEmail(raw);
  if (!e || !e.includes("@")) return e;
  const [local, domain] = e.split("@");
  if (domain === "gmail.com" || domain === "googlemail.com") {
    return `${local.split("+")[0].replace(/\./g, "")}@gmail.com`;
  }
  return `${local.split("+")[0]}@${domain}`;
}

/** Similitud Jaro-Winkler (0–1). */
export function jaroWinkler(s1: string, s2: string): number {
  if (s1 === s2) return s1.length ? 1 : 0;
  if (!s1.length || !s2.length) return 0;
  const range = Math.max(0, Math.floor(Math.max(s1.length, s2.length) / 2) - 1);
  const m1 = new Array<boolean>(s1.length).fill(false);
  const m2 = new Array<boolean>(s2.length).fill(false);
  let matches = 0;
  for (let i = 0; i < s1.length; i++) {
    const lo = Math.max(0, i - range);
    const hi = Math.min(i + range + 1, s2.length);
    for (let j = lo; j < hi; j++) {
      if (m2[j] || s1[i] !== s2[j]) continue;
      m1[i] = m2[j] = true;
      matches++;
      break;
    }
  }
  if (!matches) return 0;
  let t = 0;
  let k = 0;
  for (let i = 0; i < s1.length; i++) {
    if (!m1[i]) continue;
    while (!m2[k]) k++;
    if (s1[i] !== s2[k]) t++;
    k++;
  }
  const jaro = (matches / s1.length + matches / s2.length + (matches - t / 2) / matches) / 3;
  let prefix = 0;
  while (prefix < 4 && s1[prefix] === s2[prefix]) prefix++;
  return jaro + prefix * 0.1 * (1 - jaro);
}

/**
 * Similitud entre dos nombres completos, tolerante al orden de las palabras
 * ("García Ana" ≈ "Ana García") y a apellidos omitidos ("Ana" vs "Ana García" no
 * cuenta: hace falta apellido en ambos para considerarlo señal).
 */
export function nameSimilarity(a: DuplicateCandidateGuest, b: DuplicateCandidateGuest): number {
  const na = fullName(a);
  const nb = fullName(b);
  if (!na || !nb) return 0;
  const direct = jaroWinkler(na, nb);
  const sorted = (s: string) => s.split(" ").sort().join(" ");
  return Math.max(direct, jaroWinkler(sorted(na), sorted(nb)));
}

export const NAME_SIMILARITY_THRESHOLD = 0.92;

function blockKeys(g: DuplicateCandidateGuest): string[] {
  const first = normalizeName(g.firstName);
  const last = normalizeName(g.lastName);
  if (!first || !last) return [];
  // Ambos órdenes para cubrir nombre y apellido intercambiados.
  return [`${first[0]}|${last[0]}`, `${last[0]}|${first[0]}`];
}

function pairKey(x: string, y: string): [string, string] {
  return x < y ? [x, y] : [y, x];
}

/** Puntuación según señales: teléfono 60, email 50, nombre hasta 40. Máximo 100. */
export function scorePair(reasons: DuplicateReason[], similarity: number): number {
  let score = 0;
  if (reasons.includes("phone")) score += 60;
  if (reasons.includes("email")) score += 50;
  if (reasons.includes("name")) score += Math.round(40 * similarity);
  else if (similarity >= 0.8) score += 15;
  return Math.min(100, score);
}

/**
 * Devuelve las parejas candidatas ordenadas por confianza.
 * `dismissed` contiene claves "a|b" (ids ordenados) marcadas como "no es duplicado".
 */
export function findDuplicatePairs(
  guests: DuplicateCandidateGuest[],
  dismissed: Set<string> = new Set(),
): DuplicatePair[] {
  const pairs = new Map<string, { a: string; b: string; reasons: Set<DuplicateReason> }>();
  const byId = new Map(guests.map((g) => [g.id, g]));

  const add = (x: string, y: string, reason: DuplicateReason) => {
    if (x === y) return;
    const [a, b] = pairKey(x, y);
    const key = `${a}|${b}`;
    if (dismissed.has(key)) return;
    const entry = pairs.get(key) ?? { a, b, reasons: new Set<DuplicateReason>() };
    entry.reasons.add(reason);
    pairs.set(key, entry);
  };

  const groupBy = (keyFn: (g: DuplicateCandidateGuest) => string | null, reason: DuplicateReason) => {
    const groups = new Map<string, string[]>();
    for (const g of guests) {
      const k = keyFn(g);
      if (!k) continue;
      const list = groups.get(k) ?? [];
      list.push(g.id);
      groups.set(k, list);
    }
    for (const ids of groups.values()) {
      // Un grupo enorme suele ser un dato genérico (p. ej. teléfono del local): se ignora.
      if (ids.length < 2 || ids.length > 20) continue;
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) add(ids[i], ids[j], reason);
      }
    }
  };

  groupBy((g) => normalizePhone(g.phone), "phone");
  groupBy((g) => emailKey(g.email), "email");

  const blocks = new Map<string, DuplicateCandidateGuest[]>();
  for (const g of guests) {
    for (const k of blockKeys(g)) {
      const list = blocks.get(k) ?? [];
      list.push(g);
      blocks.set(k, list);
    }
  }
  for (const list of blocks.values()) {
    if (list.length > 500) continue;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (nameSimilarity(list[i], list[j]) >= NAME_SIMILARITY_THRESHOLD) {
          add(list[i].id, list[j].id, "name");
        }
      }
    }
  }

  const result: DuplicatePair[] = [];
  for (const { a, b, reasons } of pairs.values()) {
    const ga = byId.get(a)!;
    const gb = byId.get(b)!;
    const similarity = Math.round(nameSimilarity(ga, gb) * 100) / 100;
    const list = [...reasons].sort(
      (x, y) => (["phone", "email", "name"] as const).indexOf(x) - (["phone", "email", "name"] as const).indexOf(y),
    );
    result.push({ a, b, reasons: list, score: scorePair(list, similarity), nameSimilarity: similarity });
  }
  return result.sort((x, y) => y.score - x.score || x.a.localeCompare(y.a));
}

export function dismissalKey(x: string, y: string): string {
  const [a, b] = pairKey(x, y);
  return `${a}|${b}`;
}
