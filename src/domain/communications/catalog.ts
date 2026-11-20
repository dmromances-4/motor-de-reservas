import type { NotificationType } from "@/generated/prisma/client";

/**
 * Correos al cliente editables por el local. El resto de NotificationType
 * (REMINDER_24H, REMINDER_2H, WAITLIST) siguen con su texto fijo.
 *
 * Este módulo es puro (sin Prisma) para poder usarse en cliente (vista previa).
 */
export const TEMPLATE_TYPES = [
  "CONFIRMATION",
  "RECEIVED",
  "GROUP_REQUEST",
  "VALIDATED",
  "MODIFIED",
  "CANCELLATION",
  "RECONFIRMATION_REQUEST",
  "RECONFIRMED",
  "NO_SHOW",
] as const satisfies readonly NotificationType[];

export type TemplateType = (typeof TEMPLATE_TYPES)[number];

export function isTemplateType(type: string): type is TemplateType {
  return (TEMPLATE_TYPES as readonly string[]).includes(type);
}

/** Tipos que solo deben enviarse una vez por reserva. */
export const ONE_SHOT_TYPES: readonly NotificationType[] = [
  "CONFIRMATION",
  "RECEIVED",
  "GROUP_REQUEST",
  "VALIDATED",
  "CANCELLATION",
  "RECONFIRMATION_REQUEST",
  "RECONFIRMED",
  "NO_SHOW",
];

export type EmailTemplateDefinition = {
  type: TemplateType;
  label: string;
  description: string;
  subject: string;
  body: string;
};

export const TEMPLATE_VARIABLES: { key: string; description: string }[] = [
  { key: "nombre", description: "Nombre del cliente" },
  { key: "apellidos", description: "Apellidos del cliente" },
  { key: "fecha", description: "Fecha de la reserva" },
  { key: "hora", description: "Hora de la reserva" },
  { key: "personas", description: "Número de comensales" },
  { key: "servicio", description: "Servicio (comida, cena…)" },
  { key: "codigo", description: "Código de la reserva" },
  { key: "local", description: "Nombre del local" },
  { key: "direccion_local", description: "Dirección del local" },
  { key: "telefono_local", description: "Teléfono del local" },
  { key: "enlace_gestionar", description: "Enlace para ver/gestionar la reserva" },
  { key: "enlace_cancelar", description: "Enlace para cancelar la reserva" },
  { key: "enlace_reconfirmar", description: "Enlace para reconfirmar la reserva" },
];

const DETAILS = `**Fecha:** {{fecha}}
**Hora:** {{hora}}
**Personas:** {{personas}}`;

export const EMAIL_TEMPLATE_DEFAULTS: Record<TemplateType, EmailTemplateDefinition> = {
  CONFIRMATION: {
    type: "CONFIRMATION",
    label: "Reserva confirmada",
    description: "Se envía al crear una reserva que queda confirmada al momento.",
    subject: "Tu reserva en {{local}} está confirmada",
    body: `Hola {{nombre}},

¡Gracias por reservar en {{local}}! Tu reserva está confirmada.

${DETAILS}

Si necesitas cambiar o cancelar tu reserva, puedes hacerlo aquí: [Gestionar mi reserva]({{enlace_gestionar}})

¡Te esperamos!`,
  },
  RECEIVED: {
    type: "RECEIVED",
    label: "Reserva recibida",
    description:
      "Se envía cuando el local valida las reservas a mano: confirma que la solicitud ha llegado.",
    subject: "Hemos recibido tu solicitud de reserva en {{local}}",
    body: `Hola {{nombre}},

Hemos recibido tu solicitud de reserva en {{local}}. En breve la revisaremos y te enviaremos la confirmación.

${DETAILS}

Puedes consultar el estado de tu reserva aquí: [Ver mi reserva]({{enlace_gestionar}})`,
  },
  GROUP_REQUEST: {
    type: "GROUP_REQUEST",
    label: "Solicitud de grupo",
    description:
      "Acuse de recibo para reservas de grupo (a partir del nº de personas configurado).",
    subject: "Solicitud de reserva de grupo en {{local}}",
    body: `Hola {{nombre}},

Gracias por pensar en {{local}} para tu grupo. Hemos recibido tu solicitud para {{personas}} personas y nos pondremos en contacto contigo para confirmarla y concretar los detalles.

${DETAILS}

Puedes consultar tu solicitud aquí: [Ver mi reserva]({{enlace_gestionar}})`,
  },
  VALIDATED: {
    type: "VALIDATED",
    label: "Reserva validada",
    description: "Se envía cuando el local valida (confirma) una reserva pendiente.",
    subject: "¡Tu reserva en {{local}} ha sido confirmada!",
    body: `Hola {{nombre}},

¡Buenas noticias! Hemos revisado tu solicitud y tu reserva en {{local}} queda confirmada.

${DETAILS}

Si necesitas cambiar o cancelar tu reserva, puedes hacerlo aquí: [Gestionar mi reserva]({{enlace_gestionar}})`,
  },
  MODIFIED: {
    type: "MODIFIED",
    label: "Reserva modificada",
    description: "Se envía cuando cambian la fecha, la hora o el número de personas.",
    subject: "Tu reserva en {{local}} ha sido modificada",
    body: `Hola {{nombre}},

Tu reserva en {{local}} ha sido modificada. Estos son los datos actualizados:

${DETAILS}

Si algo no es correcto, puedes gestionarla aquí: [Gestionar mi reserva]({{enlace_gestionar}})`,
  },
  CANCELLATION: {
    type: "CANCELLATION",
    label: "Reserva cancelada",
    description:
      "Se envía cuando se cancela la reserva, tanto por el cliente desde su enlace como por el local.",
    subject: "Tu reserva en {{local}} ha sido cancelada",
    body: `Hola {{nombre}},

Te confirmamos que tu reserva en {{local}} del {{fecha}} a las {{hora}} para {{personas}} personas ha sido cancelada.

Esperamos verte pronto por aquí.`,
  },
  RECONFIRMATION_REQUEST: {
    type: "RECONFIRMATION_REQUEST",
    label: "Recordatorio de reconfirmación",
    description:
      "Se envía unos días antes de la reserva pidiendo al cliente que confirme su asistencia.",
    subject: "¿Nos confirmas tu reserva en {{local}}?",
    body: `Hola {{nombre}},

Se acerca tu reserva en {{local}} y queremos asegurarnos de que todo sigue en pie.

${DETAILS}

Por favor, confirma tu asistencia: [Sí, asistiré]({{enlace_reconfirmar}})

¿Ya no puedes venir? Avísanos y liberaremos la mesa: [Cancelar mi reserva]({{enlace_cancelar}})`,
  },
  RECONFIRMED: {
    type: "RECONFIRMED",
    label: "Reserva reconfirmada",
    description: "Se envía cuando el cliente reconfirma su asistencia desde el enlace.",
    subject: "¡Gracias por reconfirmar tu reserva en {{local}}!",
    body: `Hola {{nombre}},

Gracias por confirmar tu asistencia. ¡Todo listo!

${DETAILS}

Nos vemos pronto en {{local}}.`,
  },
  NO_SHOW: {
    type: "NO_SHOW",
    label: "No presentado",
    description: "Se envía cuando la reserva se marca como «no presentado».",
    subject: "Te hemos echado de menos en {{local}}",
    body: `Hola {{nombre}},

Te esperábamos el {{fecha}} a las {{hora}} en {{local}}, pero no pudimos verte. ¡Te hemos echado de menos!

Esperamos que todo esté bien. Cuando quieras, estaremos encantados de recibirte.

La próxima vez, si no puedes venir, te agradeceremos que canceles la reserva para poder ofrecer la mesa a otra persona.`,
  },
};

/** Reserva de ejemplo para la vista previa en el panel. */
export const SAMPLE_RESERVATION = {
  firstName: "Lucía",
  lastName: "Martín",
  dateTime: "2026-12-12T20:30:00.000Z",
  partySize: 4,
  serviceName: "Cena",
  confirmationCode: "DEMO1234",
};
