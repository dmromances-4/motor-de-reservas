import { z } from "zod";
import { formatCents } from "./guest-stats";

/**
 * Etiquetas automáticas: reglas configurables por local que se recalculan
 * desde las estadísticas del cliente. Cada asignación guarda el motivo.
 *
 * Se persisten como `GuestTag` con `autoRule` + `autoConfig`; las asignaciones
 * llevan `source = "AUTO"` y `reason`.
 */

export const AUTO_TAG_RULES = ["VIP", "REGULAR", "AT_RISK", "NEW", "NO_SHOW_REPEAT"] as const;
export type AutoTagRule = (typeof AUTO_TAG_RULES)[number];

export function isAutoTagRule(v: unknown): v is AutoTagRule {
  return typeof v === "string" && (AUTO_TAG_RULES as readonly string[]).includes(v);
}

const intOrNull = (min: number, max: number) =>
  z.number().int().min(min).max(max).nullable();

export const autoTagConfigSchemas = {
  VIP: z.object({
    enabled: z.boolean(),
    /** VIP si alcanza cualquiera de los dos umbrales (null = no se usa). */
    minVisits: intOrNull(1, 1000),
    minSpendCents: intOrNull(100, 100_000_000),
  }),
  REGULAR: z.object({
    enabled: z.boolean(),
    minVisits: z.number().int().min(2).max(365),
    windowDays: z.number().int().min(7).max(1095),
  }),
  AT_RISK: z.object({
    enabled: z.boolean(),
    minVisits: z.number().int().min(1).max(1000),
    inactiveDays: z.number().int().min(14).max(1095),
  }),
  NEW: z.object({
    enabled: z.boolean(),
    windowDays: z.number().int().min(1).max(365),
  }),
  NO_SHOW_REPEAT: z.object({
    enabled: z.boolean(),
    minNoShows: z.number().int().min(1).max(100),
  }),
} as const;

export type AutoTagConfigs = {
  [K in AutoTagRule]: z.output<(typeof autoTagConfigSchemas)[K]>;
};

export const DEFAULT_AUTO_TAG_CONFIGS: AutoTagConfigs = {
  VIP: { enabled: true, minVisits: 10, minSpendCents: 50_000 },
  REGULAR: { enabled: true, minVisits: 3, windowDays: 180 },
  AT_RISK: { enabled: true, minVisits: 2, inactiveDays: 90 },
  NEW: { enabled: true, windowDays: 30 },
  NO_SHOW_REPEAT: { enabled: true, minNoShows: 2 },
};

export const AUTO_TAG_META: Record<
  AutoTagRule,
  { name: string; color: string; description: string }
> = {
  VIP: {
    name: "VIP",
    color: "#8b5cf6",
    description: "Clientes con muchas visitas o un gasto acumulado alto.",
  },
  REGULAR: {
    name: "Habitual",
    color: "#22c55e",
    description: "Vienen con frecuencia en el periodo reciente.",
  },
  AT_RISK: {
    name: "En riesgo",
    color: "#f97316",
    description: "Clientes recurrentes que llevan tiempo sin volver.",
  },
  NEW: {
    name: "Nuevo",
    color: "#3b82f6",
    description: "Primera visita (o alta) reciente.",
  },
  NO_SHOW_REPEAT: {
    name: "No-show reincidente",
    color: "#ef4444",
    description: "Han faltado sin avisar varias veces.",
  },
};

/** Lee la configuración guardada; si falta o no es válida usa la de por defecto. */
export function parseAutoTagConfig<K extends AutoTagRule>(rule: K, raw: unknown): AutoTagConfigs[K] {
  const res = autoTagConfigSchemas[rule].safeParse(raw);
  return (res.success ? res.data : DEFAULT_AUTO_TAG_CONFIGS[rule]) as AutoTagConfigs[K];
}

export type AutoTagStats = {
  visits: number;
  /** Visitas dentro de la ventana de la regla "Habitual". */
  recentVisits: number;
  noShows: number;
  totalSpendCents: number;
  firstVisitAt: Date | null;
  lastVisitAt: Date | null;
  createdAt: Date;
  /** Tiene una reserva futura activa. */
  hasUpcoming: boolean;
};

export type AutoTagVerdict = { rule: AutoTagRule; applies: boolean; reason: string };

const DAY = 86_400_000;
const daysBetween = (a: Date, b: Date) => Math.floor((b.getTime() - a.getTime()) / DAY);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const fmtDate = (d: Date) => d.toLocaleDateString("es-ES", { timeZone: "Europe/Madrid" });

export function evaluateAutoTag<K extends AutoTagRule>(
  rule: K,
  config: AutoTagConfigs[K],
  s: AutoTagStats,
  now: Date = new Date(),
): AutoTagVerdict {
  const no = (reason: string): AutoTagVerdict => ({ rule, applies: false, reason });
  const yes = (reason: string): AutoTagVerdict => ({ rule, applies: true, reason });
  if (!config.enabled) return no("Regla desactivada");

  switch (rule) {
    case "VIP": {
      const c = config as AutoTagConfigs["VIP"];
      const reasons: string[] = [];
      if (c.minVisits != null && s.visits >= c.minVisits) {
        reasons.push(`${plural(s.visits, "visita", "visitas")} (umbral ${c.minVisits})`);
      }
      if (c.minSpendCents != null && s.totalSpendCents >= c.minSpendCents) {
        reasons.push(
          `gasto acumulado ${formatCents(s.totalSpendCents)} (umbral ${formatCents(c.minSpendCents)})`,
        );
      }
      return reasons.length
        ? yes(capitalize(reasons.join(" y ")))
        : no("No alcanza el nº de visitas ni el gasto mínimo");
    }
    case "REGULAR": {
      const c = config as AutoTagConfigs["REGULAR"];
      return s.recentVisits >= c.minVisits
        ? yes(
            `${plural(s.recentVisits, "visita", "visitas")} en los últimos ${c.windowDays} días (mínimo ${c.minVisits})`,
          )
        : no(`${plural(s.recentVisits, "visita", "visitas")} en los últimos ${c.windowDays} días`);
    }
    case "AT_RISK": {
      const c = config as AutoTagConfigs["AT_RISK"];
      if (s.visits < c.minVisits || !s.lastVisitAt) return no("Aún no es cliente recurrente");
      if (s.hasUpcoming) return no("Tiene una reserva próxima");
      const days = daysBetween(s.lastVisitAt, now);
      return days >= c.inactiveDays
        ? yes(
            `Sin volver desde el ${fmtDate(s.lastVisitAt)} (${days} días; umbral ${c.inactiveDays}) tras ${plural(s.visits, "visita", "visitas")}`,
          )
        : no(`Última visita hace ${days} días`);
    }
    case "NEW": {
      const c = config as AutoTagConfigs["NEW"];
      if (s.visits > 1) return no("Ya ha repetido");
      const since = s.firstVisitAt ?? s.createdAt;
      const days = daysBetween(since, now);
      if (days > c.windowDays) return no(`Primer contacto hace ${days} días`);
      return s.firstVisitAt
        ? yes(`Primera visita el ${fmtDate(s.firstVisitAt)} (hace ${days} días)`)
        : yes(`Alta el ${fmtDate(s.createdAt)}, aún sin visitas`);
    }
    case "NO_SHOW_REPEAT": {
      const c = config as AutoTagConfigs["NO_SHOW_REPEAT"];
      return s.noShows >= c.minNoShows
        ? yes(`${plural(s.noShows, "no-show", "no-shows")} (umbral ${c.minNoShows})`)
        : no(plural(s.noShows, "no-show", "no-shows"));
    }
  }
  return no("Regla desconocida");
}

function capitalize(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export type DesiredAssignment = { tagId: string; reason: string };
export type CurrentAutoAssignment = { tagId: string; reason: string | null };

/**
 * Diferencia entre las asignaciones automáticas actuales y las deseadas.
 * Las asignaciones manuales de la misma etiqueta no se tocan (no aparecen en `current`).
 */
export function diffAutoAssignments(
  current: CurrentAutoAssignment[],
  desired: DesiredAssignment[],
): { add: DesiredAssignment[]; remove: string[]; update: DesiredAssignment[] } {
  const cur = new Map(current.map((c) => [c.tagId, c.reason]));
  const want = new Map(desired.map((d) => [d.tagId, d.reason]));
  const add: DesiredAssignment[] = [];
  const update: DesiredAssignment[] = [];
  for (const [tagId, reason] of want) {
    if (!cur.has(tagId)) add.push({ tagId, reason });
    else if (cur.get(tagId) !== reason) update.push({ tagId, reason });
  }
  const remove = [...cur.keys()].filter((id) => !want.has(id));
  return { add, remove, update };
}
