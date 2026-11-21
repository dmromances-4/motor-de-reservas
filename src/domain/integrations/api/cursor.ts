/**
 * Paginación por cursor opaco (base64url de `{ v, id }`): estable aunque se
 * creen registros nuevos entre páginas. `v` es el valor del campo de orden
 * (ISO) del último elemento devuelto e `id` desempata.
 */
export type CursorValue = { v: string; id: string };

export function encodeCursor(value: CursorValue): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

export function decodeCursor(raw: string | null | undefined): CursorValue | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as unknown;
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof (parsed as CursorValue).v === "string" &&
      typeof (parsed as CursorValue).id === "string" &&
      !Number.isNaN(Date.parse((parsed as CursorValue).v))
    ) {
      return { v: (parsed as CursorValue).v, id: (parsed as CursorValue).id };
    }
  } catch {
    // cursor corrupto
  }
  return null;
}

/** Condición Prisma "después del cursor" para orden ascendente (campo, id). */
export function afterCursorWhere<F extends string>(field: F, cursor: CursorValue) {
  const at = new Date(cursor.v);
  return {
    OR: [
      { [field]: { gt: at } },
      { [field]: at, id: { gt: cursor.id } },
    ],
  } as Record<string, unknown>;
}

/**
 * Recorta la página (se pide `limit + 1` para saber si hay más) y calcula el
 * siguiente cursor.
 */
export function paginate<T extends { id: string }>(
  rows: T[],
  limit: number,
  cursorValue: (row: T) => Date,
): { data: T[]; hasMore: boolean; nextCursor: string | null } {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const last = data[data.length - 1];
  return {
    data,
    hasMore,
    nextCursor:
      hasMore && last ? encodeCursor({ v: cursorValue(last).toISOString(), id: last.id }) : null,
  };
}
