import { STATUS_LABELS } from "@/domain/reservations/status";
import { SOURCE_LABELS } from "./guest-stats";
import { CONSENT_SOURCE_LABELS } from "./consent";

/**
 * Línea de tiempo unificada de la ficha 360º: reservas, notas, emails
 * transaccionales, reseñas, campañas y eventos de la ficha (consentimiento,
 * fusiones, preferencias, RGPD). Lógica pura, ordenada de más reciente a más antigua.
 */

export type TimelineKind =
  | "reservation"
  | "note"
  | "email"
  | "review"
  | "campaign"
  | "consent"
  | "merge"
  | "preferences"
  | "gdpr";

export type TimelineItem = {
  id: string;
  kind: TimelineKind;
  at: Date;
  title: string;
  detail?: string;
  /** Estado de reserva (para pintar la píldora de estado). */
  status?: string;
  href?: string;
  tone?: "default" | "success" | "warning" | "danger";
};

export const TIMELINE_KIND_LABELS: Record<TimelineKind, string> = {
  reservation: "Reservas",
  note: "Notas",
  email: "Emails",
  review: "Reseñas",
  campaign: "Campañas",
  consent: "Consentimiento",
  merge: "Fusiones",
  preferences: "Preferencias",
  gdpr: "RGPD",
};

export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  CONFIRMATION: "Confirmación de reserva",
  REMINDER_24H: "Recordatorio 24 h",
  REMINDER_2H: "Recordatorio 2 h",
  CANCELLATION: "Cancelación",
  WAITLIST: "Lista de espera",
  RECEIVED: "Reserva recibida",
  GROUP_REQUEST: "Solicitud de grupo",
  VALIDATED: "Reserva validada",
  MODIFIED: "Reserva modificada",
  RECONFIRMATION_REQUEST: "Petición de reconfirmación",
  RECONFIRMED: "Reconfirmada por el cliente",
  NO_SHOW: "Aviso de no-show",
};

const CHANNEL_LABELS: Record<string, string> = { EMAIL: "Email", SMS: "SMS", WHATSAPP: "WhatsApp" };

export type TimelineInput = {
  reservations: Array<{
    id: string;
    dateTime: Date;
    partySize: number;
    status: string;
    source: string;
    notes: string | null;
    serviceName?: string | null;
  }>;
  notes: Array<{ id: string; body: string; pinned: boolean; createdAt: Date; authorName?: string | null }>;
  notifications: Array<{
    id: string;
    type: string;
    status: string;
    recipient: string;
    createdAt: Date;
    sentAt: Date | null;
    reservationId: string | null;
  }>;
  reviews: Array<{ id: string; rating: number; comment: string | null; createdAt: Date }>;
  deliveries: Array<{
    id: string;
    campaignName: string;
    channel: string;
    status: string;
    createdAt: Date;
    sentAt: Date | null;
  }>;
  events: Array<{ id: string; type: string; data: unknown; actorName: string | null; createdAt: Date }>;
};

function reservationTone(status: string): TimelineItem["tone"] {
  if (status === "NO_SHOW") return "danger";
  if (status === "CANCELLED") return "warning";
  if (status === "RELEASED" || status === "COMPLETED") return "success";
  return "default";
}

function consentDetail(data: Record<string, unknown>): string {
  const channels = [
    data.marketingEmail && "Email",
    data.marketingSms && "SMS",
    data.marketingWhatsapp && "WhatsApp",
  ].filter(Boolean);
  const source =
    typeof data.source === "string" && data.source in CONSENT_SOURCE_LABELS
      ? CONSENT_SOURCE_LABELS[data.source as keyof typeof CONSENT_SOURCE_LABELS]
      : null;
  const base = channels.length ? `Acepta: ${channels.join(", ")}` : "Sin consentimiento";
  return source ? `${base} · ${source}` : base;
}

function eventItem(e: TimelineInput["events"][number]): TimelineItem | null {
  const data = (e.data && typeof e.data === "object" ? e.data : {}) as Record<string, unknown>;
  const by = e.actorName ? ` · ${e.actorName}` : "";
  switch (e.type) {
    case "CONSENT_CHANGED":
      return {
        id: `ev-${e.id}`,
        kind: "consent",
        at: e.createdAt,
        title: "Cambio de consentimiento",
        detail: consentDetail(data) + by,
      };
    case "MERGED":
      return {
        id: `ev-${e.id}`,
        kind: "merge",
        at: e.createdAt,
        title: `Fusionado con ${typeof data.mergedName === "string" ? data.mergedName : "otro cliente"}`,
        detail:
          typeof data.reservations === "number"
            ? `${data.reservations} reserva(s) y ${data.notes ?? 0} nota(s) reasignadas${by}`
            : by.slice(3) || undefined,
      };
    case "PREFERENCES_UPDATED":
      return {
        id: `ev-${e.id}`,
        kind: "preferences",
        at: e.createdAt,
        title: "Preferencias actualizadas",
        detail: by.slice(3) || undefined,
      };
    case "DATA_EXPORTED":
      return {
        id: `ev-${e.id}`,
        kind: "gdpr",
        at: e.createdAt,
        title: "Exportación de datos (RGPD)",
        detail: by.slice(3) || undefined,
      };
    case "ANONYMIZED":
      return {
        id: `ev-${e.id}`,
        kind: "gdpr",
        at: e.createdAt,
        title: "Datos anonimizados (derecho al olvido)",
        detail: by.slice(3) || undefined,
        tone: "warning",
      };
    default:
      return null;
  }
}

export function buildGuestTimeline(input: TimelineInput): TimelineItem[] {
  const items: TimelineItem[] = [];

  for (const r of input.reservations) {
    const parts = [
      `${r.partySize} pax`,
      r.serviceName ?? null,
      SOURCE_LABELS[r.source] ?? r.source,
      r.notes ? `«${r.notes}»` : null,
    ].filter(Boolean);
    items.push({
      id: `res-${r.id}`,
      kind: "reservation",
      at: r.dateTime,
      title: `Reserva · ${STATUS_LABELS[r.status as keyof typeof STATUS_LABELS] ?? r.status}`,
      detail: parts.join(" · "),
      status: r.status,
      href: `/dashboard/reservations/${r.id}`,
      tone: reservationTone(r.status),
    });
  }

  for (const n of input.notes) {
    items.push({
      id: `note-${n.id}`,
      kind: "note",
      at: n.createdAt,
      title: n.pinned ? "Nota fijada" : "Nota interna",
      detail: n.authorName ? `${n.body} — ${n.authorName}` : n.body,
    });
  }

  for (const n of input.notifications) {
    items.push({
      id: `mail-${n.id}`,
      kind: "email",
      at: n.sentAt ?? n.createdAt,
      title: `Email: ${NOTIFICATION_TYPE_LABELS[n.type] ?? n.type}`,
      detail: `${n.status === "SENT" ? "Enviado" : n.status === "FAILED" ? "Fallido" : "Pendiente"} a ${n.recipient}`,
      href: n.reservationId ? `/dashboard/reservations/${n.reservationId}` : undefined,
      tone: n.status === "FAILED" ? "danger" : "default",
    });
  }

  for (const r of input.reviews) {
    items.push({
      id: `rev-${r.id}`,
      kind: "review",
      at: r.createdAt,
      title: `Reseña ${"★".repeat(Math.max(0, Math.min(5, r.rating)))}${"☆".repeat(Math.max(0, 5 - r.rating))}`,
      detail: r.comment ?? undefined,
      tone: r.rating <= 2 ? "danger" : r.rating >= 4 ? "success" : "default",
    });
  }

  for (const d of input.deliveries) {
    items.push({
      id: `camp-${d.id}`,
      kind: "campaign",
      at: d.sentAt ?? d.createdAt,
      title: `Campaña «${d.campaignName}»`,
      detail: `${CHANNEL_LABELS[d.channel] ?? d.channel} · ${d.status === "SENT" ? "enviada" : d.status === "FAILED" ? "fallida" : "pendiente"}`,
      tone: d.status === "FAILED" ? "danger" : "default",
    });
  }

  for (const e of input.events) {
    const item = eventItem(e);
    if (item) items.push(item);
  }

  return items.sort((a, b) => b.at.getTime() - a.at.getTime() || a.id.localeCompare(b.id));
}
