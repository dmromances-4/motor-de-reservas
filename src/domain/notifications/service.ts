import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { appBaseUrl } from "@/lib/google";
import { BRAND_NAME, emailFrom } from "@/lib/brand";
import { formatDate, formatTime } from "@/lib/utils";
import type { NotificationType } from "@/generated/prisma/client";
import {
  ONE_SHOT_TYPES,
  isTemplateType,
} from "@/domain/communications/catalog";
import {
  buildTemplateVars,
  renderReservationEmail,
} from "@/domain/communications/render";
import {
  buildReservationLinks,
  createReservationToken,
} from "@/domain/communications/token";
import {
  isPlaceholderEmail,
  selectReconfirmationCandidates,
} from "@/domain/communications/rules";

type ReservationWithRelations = {
  id: string;
  venueId: string;
  dateTime: Date;
  partySize: number;
  confirmationCode: string;
  guest: { firstName: string; lastName?: string | null; email: string | null };
  service: { name: string };
  venue: {
    name: string;
    timezone: string;
    primaryColor?: string | null;
    address?: string | null;
    phone?: string | null;
  };
};

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

/** Emails sin plantilla editable (recordatorios 24h/2h, lista de espera). */
function buildLegacyEmail(
  type: NotificationType,
  reservation: ReservationWithRelations,
): { subject: string; html: string } {
  const name = reservation.guest.firstName;
  const venueName = reservation.venue.name;
  const when = `${formatDate(reservation.dateTime, reservation.venue.timezone)} a las ${formatTime(reservation.dateTime, reservation.venue.timezone)}`;

  switch (type) {
    case "REMINDER_24H":
      return {
        subject: `Recordatorio: reserva mañana en ${venueName}`,
        html: `<p>Hola ${name},</p><p>Te recordamos tu reserva mañana en <strong>${venueName}</strong> (${when}, ${reservation.partySize} comensales).</p>`,
      };
    case "REMINDER_2H":
      return {
        subject: `Tu reserva en ${venueName} es en 2 horas`,
        html: `<p>Hola ${name},</p><p>Tu mesa en <strong>${venueName}</strong> te espera hoy a las ${formatTime(reservation.dateTime, reservation.venue.timezone)}.</p>`,
      };
    default:
      return {
        subject: `Actualización de reserva en ${venueName}`,
        html: `<p>Hola ${name},</p><p>Hay una actualización sobre tu reserva en ${venueName}.</p>`,
      };
  }
}

/** Enlaces públicos firmados de la reserva (gestionar / cancelar / reconfirmar). */
export function reservationLinksFor(reservation: { id: string; dateTime: Date }) {
  try {
    const token = createReservationToken(reservation.id, reservation.dateTime);
    return buildReservationLinks(token, appBaseUrl());
  } catch {
    // Sin AUTH_SECRET / RESERVATION_LINK_SECRET no podemos firmar enlaces.
    const fallback = appBaseUrl();
    return { manage: fallback, cancel: fallback, reconfirm: fallback };
  }
}

async function buildEmail(
  type: NotificationType,
  reservation: ReservationWithRelations,
): Promise<{ subject: string; html: string; text?: string } | null> {
  if (!isTemplateType(type)) return buildLegacyEmail(type, reservation);

  const template = await prisma.venueEmailTemplate.findUnique({
    where: { venueId_type: { venueId: reservation.venueId, type } },
  });
  if (template && !template.enabled) return null;

  const vars = buildTemplateVars({
    firstName: reservation.guest.firstName,
    lastName: reservation.guest.lastName,
    dateTime: reservation.dateTime,
    partySize: reservation.partySize,
    serviceName: reservation.service.name,
    confirmationCode: reservation.confirmationCode,
    venue: reservation.venue,
    timezone: reservation.venue.timezone,
    links: reservationLinksFor(reservation),
  });

  return renderReservationEmail({
    type,
    template,
    vars,
    venue: reservation.venue,
    baseUrl: appBaseUrl(),
  });
}

/**
 * Envía un email transaccional al cliente y lo registra en NotificationLog.
 * - Respeta la plantilla del local (y si está desactivada no envía).
 * - Los tipos "de una sola vez" no se repiten para la misma reserva.
 * - Sin RESEND_API_KEY se escribe en consola y se marca como enviado.
 */
export async function sendReservationNotification(
  reservation: ReservationWithRelations,
  type: NotificationType,
) {
  const email = reservation.guest.email;
  if (!email || isPlaceholderEmail(email)) return null;

  if (ONE_SHOT_TYPES.includes(type)) {
    const previous = await prisma.notificationLog.findFirst({
      where: {
        reservationId: reservation.id,
        type,
        status: { in: ["PENDING", "SENT"] },
      },
      select: { id: true },
    });
    if (previous) return null;
  }

  const built = await buildEmail(type, reservation);
  if (!built) return null;
  const { subject, html, text } = built;

  const log = await prisma.notificationLog.create({
    data: {
      venueId: reservation.venueId,
      reservationId: reservation.id,
      type,
      recipient: email,
      status: "PENDING",
    },
  });

  try {
    const from = emailFrom(`${reservation.venue.name} · ${BRAND_NAME}`);
    if (resend && from) {
      const result = await resend.emails.send({
        from,
        to: email,
        subject,
        html,
        text,
      });
      if (result.error) throw new Error(result.error.message);
    } else {
      console.log(
        `[EMAIL ${type}] (sin RESEND_API_KEY, no se envía) To: ${email}\nSubject: ${subject}\n${text ?? html}`,
      );
    }

    return prisma.notificationLog.update({
      where: { id: log.id },
      data: { status: "SENT", sentAt: new Date() },
    });
  } catch (error) {
    return prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: "FAILED",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
      },
    });
  }
}

/** Igual que sendReservationNotification pero nunca lanza (para no romper el flujo de reserva). */
export async function safeSendReservationNotification(
  reservation: ReservationWithRelations,
  type: NotificationType,
) {
  try {
    return await sendReservationNotification(reservation, type);
  } catch (error) {
    console.error(`[EMAIL ${type}] error preparando el envío`, error);
    return null;
  }
}

export async function processPendingReminders() {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const in2h = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const windowMs = 15 * 60 * 1000;

  const reservations24 = await prisma.reservation.findMany({
    where: {
      status: { in: ["CONFIRMED", "PENDING"] },
      dateTime: {
        gte: new Date(in24h.getTime() - windowMs),
        lte: new Date(in24h.getTime() + windowMs),
      },
      notificationLogs: { none: { type: "REMINDER_24H", status: "SENT" } },
    },
    include: { guest: true, service: true, venue: true },
  });

  const reservations2 = await prisma.reservation.findMany({
    where: {
      status: { in: ["CONFIRMED", "PENDING"] },
      dateTime: {
        gte: new Date(in2h.getTime() - windowMs),
        lte: new Date(in2h.getTime() + windowMs),
      },
      notificationLogs: { none: { type: "REMINDER_2H", status: "SENT" } },
    },
    include: { guest: true, service: true, venue: true },
  });

  for (const r of reservations24) {
    await sendReservationNotification(r, "REMINDER_24H");
  }
  for (const r of reservations2) {
    await sendReservationNotification(r, "REMINDER_2H");
  }

  return { sent24h: reservations24.length, sent2h: reservations2.length };
}

/**
 * Cron de reconfirmación: para cada local con la reconfirmación activa envía
 * el recordatorio N días antes a las reservas confirmadas sin reconfirmar.
 */
export async function processReconfirmationRequests(now: Date = new Date()) {
  const settings = await prisma.venueCommunicationSettings.findMany({
    where: { reconfirmationEnabled: true },
  });
  if (settings.length === 0) return { venues: 0, candidates: 0, sent: 0 };

  const settingsByVenue = new Map(settings.map((s) => [s.venueId, s]));
  const maxDays = Math.max(
    ...settings.map((s) => Math.max(1, s.reconfirmationDaysBefore)),
  );

  const reservations = await prisma.reservation.findMany({
    where: {
      venueId: { in: [...settingsByVenue.keys()] },
      status: "CONFIRMED",
      reconfirmedAt: null,
      dateTime: {
        gt: now,
        lte: new Date(now.getTime() + maxDays * 24 * 60 * 60 * 1000),
      },
    },
    include: {
      guest: true,
      service: true,
      venue: true,
      notificationLogs: {
        where: {
          type: "RECONFIRMATION_REQUEST",
          status: { in: ["PENDING", "SENT"] },
        },
        select: { id: true },
      },
    },
  });

  const candidates = selectReconfirmationCandidates(
    reservations.map((r) => ({
      ...r,
      guestEmail: r.guest.email,
      alreadyRequested: r.notificationLogs.length > 0,
    })),
    settingsByVenue,
    now,
  );

  let sent = 0;
  for (const r of candidates) {
    const log = await safeSendReservationNotification(r, "RECONFIRMATION_REQUEST");
    if (log?.status === "SENT") sent++;
  }

  return { venues: settings.length, candidates: candidates.length, sent };
}

/**
 * Emails de cuenta (recuperar contraseña, invitaciones de equipo). No se
 * registran en NotificationLog (no pertenecen a una reserva).
 *
 * Sin RESEND_API_KEY no se envían: en desarrollo se escribe el email completo
 * en consola (incluido el enlace, para poder probar el flujo). En producción
 * solo se escribe el enlace si AUTH_LOG_EMAIL_LINKS=1, porque da acceso a la
 * cuenta y no debería quedar en los logs.
 */
export async function sendAccountEmail(params: {
  kind: "PASSWORD_RESET" | "TEAM_INVITATION" | "EMAIL_VERIFICATION";
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Enlace de acción (se muestra en consola en desarrollo). */
  link: string;
}): Promise<{ sent: boolean }> {
  const from = emailFrom();
  if (resend && from) {
    const result = await resend.emails.send({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
    });
    if (result.error) {
      console.error(`[EMAIL ${params.kind}] error de Resend: ${result.error.message}`);
      return { sent: false };
    }
    return { sent: true };
  }

  const showLink =
    process.env.NODE_ENV !== "production" ||
    process.env.AUTH_LOG_EMAIL_LINKS === "1";
  if (showLink) {
    console.log(
      `[EMAIL ${params.kind}] (sin RESEND_API_KEY, no se envía) To: ${params.to}\nSubject: ${params.subject}\nEnlace: ${params.link}\n${params.text}`,
    );
  } else {
    console.warn(
      `[EMAIL ${params.kind}] no enviado: falta RESEND_API_KEY/EMAIL_FROM (enlace omitido del log; AUTH_LOG_EMAIL_LINKS=1 para mostrarlo)`,
    );
  }
  return { sent: false };
}

/**
 * Mensaje del formulario de contacto de la web pública → CONTACT_EMAIL.
 * Sin CONTACT_EMAIL o sin RESEND_API_KEY/EMAIL_FROM se escribe en el log.
 */
export async function sendContactEmail(input: {
  name: string;
  venue: string;
  email: string;
  phone: string;
  message: string;
  lang: string;
}): Promise<{ delivered: boolean }> {
  const to = process.env.CONTACT_EMAIL?.trim();
  const subject = `[${BRAND_NAME}] Contacto de ${input.venue} (${input.name})`;
  const rows: Array<[string, string]> = [
    ["Nombre", input.name],
    ["Restaurante", input.venue],
    ["Email", input.email],
    ["Teléfono", input.phone || "—"],
    ["Idioma", input.lang],
  ];
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${input.message}`;
  const esc = (v: string) =>
    v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const html = `<table style="font-family:Arial,sans-serif;font-size:14px">${rows
    .map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#666">${k}</td><td>${esc(v)}</td></tr>`)
    .join("")}</table><p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">${esc(input.message)}</p>`;

  const from = emailFrom(`${BRAND_NAME} · Web`);
  if (!to || !resend || !from) {
    console.log(
      `[EMAIL CONTACT] (${!to ? "sin CONTACT_EMAIL" : "sin RESEND_API_KEY/EMAIL_FROM"}, no se envía) To: ${to ?? "—"}\nSubject: ${subject}\n${text}`,
    );
    return { delivered: false };
  }
  const result = await resend.emails.send({ from, to, replyTo: input.email, subject, html, text });
  if (result.error) throw new Error(result.error.message);
  return { delivered: true };
}
