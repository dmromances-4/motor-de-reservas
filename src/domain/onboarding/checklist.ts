/**
 * Checklist "Primeros pasos" del panel. Puro: el servicio reúne los hechos del
 * local y aquí se decide qué está hecho y qué falta.
 */

export const CHECKLIST_ITEMS = ["profile", "floor", "team", "test", "web", "communications"] as const;
export type ChecklistItemId = (typeof CHECKLIST_ITEMS)[number];

/** Elementos que se marcan a mano (no se pueden detectar desde la base). */
export const MANUAL_CHECKLIST_ITEMS: readonly ChecklistItemId[] = ["web", "communications"];

export type ChecklistFacts = {
  profileGaps: string[];
  tableCount: number;
  capacityMode: string;
  teamMembers: number;
  pendingInvitations: number;
  /** Reservas reales (sin contar los datos de ejemplo). */
  realReservations: number;
  communicationsConfigured: boolean;
  manualDone: readonly string[];
};

export type ChecklistItem = {
  id: ChecklistItemId;
  title: string;
  description: string;
  href: string;
  cta: string;
  done: boolean;
  /** Se puede marcar como hecho a mano. */
  manual: boolean;
};

export function buildChecklist(f: ChecklistFacts, slug: string): ChecklistItem[] {
  const gaps = f.profileGaps;
  return [
    {
      id: "profile",
      title: "Completa el perfil",
      description:
        gaps.length === 0
          ? "Tu ficha tiene descripción, foto, cocina, dirección y precio."
          : `Falta: ${gaps.join(", ")}.`,
      href: "/dashboard/settings/profile",
      cta: "Completar perfil",
      done: gaps.length === 0,
      manual: false,
    },
    {
      id: "floor",
      title: "Configura el plano de sala",
      description:
        f.tableCount > 0
          ? `${f.tableCount} ${f.tableCount === 1 ? "mesa" : "mesas"} en el plano.`
          : "Coloca tus mesas para asignarlas a cada reserva.",
      href: "/dashboard/floor-plan?modo=editor",
      cta: "Abrir el editor",
      done: f.tableCount > 0,
      manual: false,
    },
    {
      id: "team",
      title: "Invita a tu equipo",
      description:
        f.teamMembers > 1 || f.pendingInvitations > 0
          ? "Tu equipo ya tiene acceso al panel."
          : "Da acceso a encargados y personal de sala, cada uno con su rol.",
      href: "/dashboard/settings/team",
      cta: "Invitar",
      done: f.teamMembers > 1 || f.pendingInvitations > 0,
      manual: false,
    },
    {
      id: "test",
      title: "Haz una reserva de prueba",
      description:
        f.realReservations > 0
          ? "Ya has recibido tu primera reserva."
          : "Reserva desde tu propio widget como lo haría un cliente.",
      href: `/book/${slug}`,
      cta: "Probar el widget",
      done: f.realReservations > 0,
      manual: false,
    },
    {
      id: "web",
      title: "Conecta tu web",
      description: "Pega el botón de reservas en tu web y en tu ficha de Google.",
      href: "/dashboard/settings/widget",
      cta: "Ver el código",
      done: f.manualDone.includes("web"),
      manual: true,
    },
    {
      id: "communications",
      title: "Activa las comunicaciones",
      description:
        f.communicationsConfigured || f.manualDone.includes("communications")
          ? "Confirmaciones y recordatorios revisados."
          : "Revisa los emails de confirmación, recordatorio y reconfirmación con tu logo y tu tono.",
      href: "/dashboard/settings/communications",
      cta: "Revisar emails",
      done: f.communicationsConfigured || f.manualDone.includes("communications"),
      manual: !f.communicationsConfigured,
    },
  ];
}

export function checklistProgress(items: ChecklistItem[]): { done: number; total: number; percent: number } {
  const done = items.filter((i) => i.done).length;
  return { done, total: items.length, percent: Math.round((done / Math.max(1, items.length)) * 100) };
}

/** El checklist se enseña a locales nuevos (o con asistente) hasta que se oculta o se completa. */
export function shouldShowChecklist(input: {
  hasOnboarding: boolean;
  dismissedAt: Date | null;
  venueCreatedAt: Date;
  allDone: boolean;
  now?: Date;
}): boolean {
  if (input.dismissedAt || input.allDone) return false;
  if (input.hasOnboarding) return true;
  const ageDays = ((input.now ?? new Date()).getTime() - input.venueCreatedAt.getTime()) / 86_400_000;
  return ageDays <= 30;
}
