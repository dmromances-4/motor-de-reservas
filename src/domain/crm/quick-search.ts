/** Datos de cliente deducidos de lo tecleado en la búsqueda rápida. */
export type QueryPrefill = { firstName?: string; lastName?: string; phone?: string; email?: string };

/** Interpreta lo tecleado como teléfono, email o nombre para crear una reserva. */
export function prefillFromQuery(q: string): QueryPrefill {
  const t = q.trim();
  if (!t) return {};
  if (t.includes("@")) return { email: t };
  if (/^[+\d][\d\s().-]{5,}$/.test(t)) return { phone: t };
  const [firstName, ...rest] = t.split(/\s+/);
  return { firstName, lastName: rest.join(" ") || undefined };
}
