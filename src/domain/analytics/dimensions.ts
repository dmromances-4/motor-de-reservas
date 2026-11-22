/**
 * Dimensiones de la analítica: canales y tramos de antelación. Fuente única
 * para el cálculo, las gráficas y la consulta SQL (los tramos generan el CASE).
 */

export const SOURCE_LABELS: Record<string, string> = {
  WIDGET: "Widget propio",
  PHONE: "Teléfono",
  WALK_IN: "Walk-in",
  MARKETPLACE: "Marketplace",
  GOOGLE: "Google",
  OPENTABLE: "OpenTable",
  THEFORK: "TheFork",
  INSTAGRAM: "Instagram",
};

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

export const CHANNEL_GROUPS = ["online", "phone", "walkIn"] as const;
export type ChannelGroup = (typeof CHANNEL_GROUPS)[number];

export const CHANNEL_GROUP_LABELS: Record<ChannelGroup, string> = {
  online: "Online",
  phone: "Teléfono",
  walkIn: "Walk-in",
};

/** Todo lo que no es teléfono ni walk-in entra por un canal online. */
export function channelGroupOf(source: string): ChannelGroup {
  if (source === "PHONE") return "phone";
  if (source === "WALK_IN") return "walkIn";
  return "online";
}

export type LeadBucket = {
  key: string;
  label: string;
  /** Etiqueta compacta para gráficas estrechas (móvil). */
  short: string;
  /** Límite superior exclusivo en minutos; null = sin límite. */
  maxMinutes: number | null;
};

const HOUR = 60;
const DAY = 24 * HOUR;

export const LEAD_TIME_BUCKETS: readonly LeadBucket[] = [
  { key: "lt2h", label: "< 2 h", short: "<2h", maxMinutes: 2 * HOUR },
  { key: "lt24h", label: "2–24 h", short: "<1d", maxMinutes: DAY },
  { key: "d1_2", label: "1–2 días", short: "1-2d", maxMinutes: 3 * DAY },
  { key: "d3_7", label: "3–7 días", short: "3-7d", maxMinutes: 8 * DAY },
  { key: "d8_14", label: "8–14 días", short: "1-2s", maxMinutes: 15 * DAY },
  { key: "d15_30", label: "15–30 días", short: "2-4s", maxMinutes: 31 * DAY },
  { key: "gt30", label: "> 30 días", short: ">1m", maxMinutes: null },
];

export function leadBucketOf(minutes: number): string {
  for (const b of LEAD_TIME_BUCKETS) {
    if (b.maxMinutes === null || minutes < b.maxMinutes) return b.key;
  }
  return LEAD_TIME_BUCKETS[LEAD_TIME_BUCKETS.length - 1].key;
}

/**
 * Expresión SQL `CASE` equivalente a `leadBucketOf` sobre una expresión de
 * minutos. Solo interpola constantes de este módulo (nunca entrada de usuario).
 */
export function leadBucketCaseSql(minutesExpr: string): string {
  const whens = LEAD_TIME_BUCKETS.filter((b) => b.maxMinutes !== null)
    .map((b) => `WHEN ${minutesExpr} < ${b.maxMinutes} THEN '${b.key}'`)
    .join(" ");
  const last = LEAD_TIME_BUCKETS[LEAD_TIME_BUCKETS.length - 1].key;
  return `CASE ${whens} ELSE '${last}' END`;
}
