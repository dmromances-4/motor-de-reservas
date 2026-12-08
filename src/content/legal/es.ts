import type { LegalChrome, LegalDoc } from "./types";

/** Textos legales en castellano (mismas variables que ca.ts). */

export const chrome: LegalChrome = {
  draftTitle: "Borrador pendiente de revisión",
  draftBody:
    "Este texto es un borrador. Los datos marcados como [PENDENT] se completarán antes de la versión definitiva.",
  updated: "Última actualización",
  version: "Versión",
  back: "Volver al inicio",
  otherDocs: "Otros textos legales",
  pending: {
    holder: "[PENDENT: titular (nombre o razón social)]",
    nif: "[PENDENT: NIF]",
    address: "[PENDENT: domicilio]",
    registry: "[PENDENT: datos registrales]",
    jurisdiction: "[PENDENT: ciudad de los juzgados]",
    hosting: "[PENDENT: proveedor de alojamiento y país]",
  },
};

export const legalNotice: LegalDoc = {
  title: "Aviso legal",
  description: "Identificación del titular de Taula Plena y condiciones de uso del sitio web.",
  sections: [
    {
      h: "1. Titular del sitio web",
      blocks: [
        "En cumplimiento del artículo 10 de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico (LSSI), se informa de que este sitio web y el servicio Taula Plena son titularidad de:",
        {
          list: [
            "Titular: {{holder}}",
            "NIF: {{nif}}",
            "Domicilio: {{address}}",
            "Datos registrales: {{registry}}",
            "Email de contacto: {{email}}",
          ],
        },
      ],
    },
    {
      h: "2. Objeto",
      blocks: [
        "Taula Plena es un software de gestión de reservas para restaurantes (widget de reservas, panel de gestión, comunicaciones con los clientes y herramientas relacionadas). Este aviso regula el acceso y el uso del sitio web público. La contratación del servicio por parte de los restaurantes se rige por las Condiciones del servicio.",
      ],
    },
    {
      h: "3. Condiciones de uso",
      blocks: [
        "El acceso al sitio web es gratuito e implica la aceptación de este aviso. La persona usuaria se compromete a hacer un uso lícito, a no introducir programas maliciosos, a no intentar acceder a áreas restringidas sin autorización y a no utilizarlo para enviar comunicaciones no solicitadas.",
      ],
    },
    {
      h: "4. Propiedad intelectual e industrial",
      blocks: [
        "Los textos, el diseño, el código, la marca «Taula Plena» y el resto de elementos del sitio pertenecen al titular o a terceros que han autorizado su uso. No pueden reproducirse, distribuirse ni transformarse sin autorización, salvo para uso personal y privado. Los nombres y marcas de los restaurantes que usan el servicio pertenecen a sus titulares.",
      ],
    },
    {
      h: "5. Responsabilidad",
      blocks: [
        "El titular trabaja para que la información sea exacta y el sitio esté disponible, pero no puede garantizar la ausencia de errores o interrupciones. La información de cada restaurante (horarios, cartas, precios, disponibilidad) la publica el propio restaurante, que es su responsable. El titular no responde de los contenidos de sitios de terceros enlazados desde esta web.",
      ],
    },
    {
      h: "6. Protección de datos y cookies",
      blocks: [
        "El tratamiento de datos personales se describe en la Política de privacidad. Este sitio solo usa cookies técnicas necesarias (sesión y seguridad), que no requieren consentimiento; no usamos cookies publicitarias ni de analítica de terceros.",
      ],
    },
    {
      h: "7. Ley aplicable",
      blocks: [
        "Este aviso se rige por la legislación española. Para cualquier controversia, las partes se someten a los juzgados y tribunales que correspondan conforme a la ley; si la persona usuaria es consumidora, los de su domicilio.",
      ],
    },
  ],
};

export const terms: LegalDoc = {
  title: "Condiciones del servicio",
  description: "Condiciones generales de contratación de Taula Plena para restaurantes.",
  sections: [
    {
      h: "1. Partes y objeto",
      blocks: [
        "Estas condiciones regulan la relación entre {{holder}} (NIF {{nif}}, domicilio en {{address}}), titular de Taula Plena («Taula Plena»), y el profesional o la empresa que crea una cuenta para gestionar uno o varios establecimientos («el Restaurante»).",
        "Taula Plena ofrece, en modalidad de software como servicio, un sistema de reservas que incluye: widget de reservas para la web del Restaurante, panel de gestión (reservas, mapa de sala, clientes, equipo), comunicaciones automáticas con los clientes, campañas, analítica y, si el Restaurante lo activa, cobro de depósitos o garantía con tarjeta a través de Stripe.",
        "El servicio se dirige exclusivamente a profesionales. Quien acepta estas condiciones declara tener capacidad para obligar al Restaurante.",
      ],
    },
    {
      h: "2. Alta y cuenta",
      blocks: [
        "Para usar el servicio hay que crear una cuenta con datos veraces y mantenerlos actualizados. El Restaurante es responsable de custodiar las credenciales, de las acciones de los usuarios que invite a su equipo y de revocar el acceso de quien ya no trabaje en él.",
        "Al crear la cuenta, el Restaurante acepta estas condiciones y el Contrato de encargo del tratamiento, que forma parte de ellas como anexo.",
      ],
    },
    {
      h: "3. Prueba gratuita y precio",
      blocks: [
        "El servicio puede probarse gratis, sin tarjeta, durante el periodo que se indique en el momento del alta. Taula Plena no cobra comisiones por reserva.",
        "Antes de que termine la prueba, Taula Plena informará al Restaurante del precio y las condiciones del plan correspondiente. No se hará ningún cargo sin que el Restaurante lo acepte expresamente. Los precios no incluyen el IVA ni el coste de los mensajes SMS o WhatsApp de las campañas, si los hay, que se informarán por separado.",
      ],
    },
    {
      h: "4. Obligaciones del Restaurante",
      blocks: [
        {
          list: [
            "Hacer un uso lícito del servicio y no usarlo para enviar comunicaciones comerciales sin el consentimiento de los destinatarios.",
            "Publicar información veraz sobre el establecimiento, la disponibilidad y las condiciones de reserva (incluidas las de depósitos, garantías y cancelación) y cumplirlas ante sus clientes.",
            "Cumplir la normativa de protección de datos como responsable del tratamiento de los datos de sus clientes, en particular el deber de informar y, cuando proceda, obtener el consentimiento.",
            "No intentar acceder a datos de otros restaurantes ni interferir en el funcionamiento del servicio.",
          ],
        },
      ],
    },
    {
      h: "5. Pagos de los clientes del Restaurante",
      blocks: [
        "Los depósitos y las garantías con tarjeta se procesan a través de Stripe. Taula Plena no almacena datos de tarjetas. El Restaurante fija y aplica esas condiciones a sus clientes y responde de las devoluciones y reclamaciones que se deriven.",
      ],
    },
    {
      h: "6. Disponibilidad y soporte",
      blocks: [
        "Taula Plena pone los medios razonables para que el servicio esté disponible y funcione correctamente, hace copias de seguridad y aplica medidas de seguridad adecuadas. Puede haber interrupciones por mantenimiento, que se intentarán hacer fuera de los horarios de servicio, o por causas ajenas. El soporte se ofrece por email en {{email}}.",
        "Taula Plena puede mejorar y modificar las funcionalidades del servicio. Si una modificación elimina una funcionalidad esencial, lo comunicará con antelación razonable.",
      ],
    },
    {
      h: "7. Datos y protección de datos",
      blocks: [
        "Los datos de los clientes del Restaurante son del Restaurante, que es su responsable del tratamiento. Taula Plena actúa como encargado del tratamiento según el Contrato de encargo del tratamiento.",
        "El Restaurante puede exportar en cualquier momento sus clientes y reservas. Los datos de los usuarios de la cuenta (nombre, email, accesos) los trata Taula Plena como responsable, según la Política de privacidad.",
      ],
    },
    {
      h: "8. Propiedad intelectual",
      blocks: [
        "Taula Plena conserva todos los derechos sobre el software, la marca y la documentación. El Restaurante obtiene un derecho de uso no exclusivo e intransferible mientras el contrato esté vigente. El Restaurante conserva los derechos sobre sus contenidos (logotipo, fotografías, textos) y autoriza a Taula Plena a usarlos solo para prestar el servicio.",
      ],
    },
    {
      h: "9. Responsabilidad",
      blocks: [
        "Taula Plena responde de los daños causados por incumplimiento doloso o negligente de sus obligaciones. Salvo dolo o culpa grave, la responsabilidad total de Taula Plena se limita al importe pagado por el Restaurante en los doce meses anteriores al hecho que la origina, y no incluye el lucro cesante ni los daños indirectos. Durante la prueba gratuita, el servicio se presta tal cual.",
      ],
    },
    {
      h: "10. Duración, baja y fin del servicio",
      blocks: [
        "El contrato es indefinido y sin permanencia. El Restaurante puede darse de baja en cualquier momento escribiendo a {{email}} o desde el panel cuando esté disponible. Taula Plena puede resolver el contrato con un preaviso de treinta días, o de inmediato en caso de incumplimiento grave (por ejemplo, envío de spam o impago).",
        "Al terminar el contrato, el Restaurante dispone de treinta días para exportar sus datos. Pasado ese plazo, Taula Plena los suprimirá o, si el Restaurante lo pide, se los devolverá, salvo los que deban conservarse por obligación legal.",
      ],
    },
    {
      h: "11. Modificaciones",
      blocks: [
        "Taula Plena puede modificar estas condiciones. Los cambios relevantes se notificarán por email con treinta días de antelación; si el Restaurante no está de acuerdo, puede darse de baja antes de que entren en vigor.",
      ],
    },
    {
      h: "12. Ley aplicable y jurisdicción",
      blocks: [
        "Estas condiciones se rigen por la legislación española. Para cualquier controversia, las partes se someten a los juzgados y tribunales de {{jurisdiction}}.",
      ],
    },
  ],
};

export const dpa: LegalDoc = {
  title: "Contrato de encargo del tratamiento",
  description:
    "Contrato entre el restaurante (responsable) y Taula Plena (encargado) conforme al artículo 28 del RGPD.",
  sections: [
    {
      h: "1. Partes",
      blocks: [
        "De una parte, el Restaurante que acepta este contrato al crear su cuenta en Taula Plena, como responsable del tratamiento («el Responsable»). De otra, {{holder}}, con NIF {{nif}} y domicilio en {{address}}, titular de Taula Plena, como encargado del tratamiento («el Encargado»).",
        "Este contrato forma parte de las Condiciones del servicio y cumple el artículo 28 del Reglamento (UE) 2016/679 (RGPD) y la Ley Orgánica 3/2018 (LOPDGDD).",
      ],
    },
    {
      h: "2. Objeto, duración, naturaleza y finalidad",
      blocks: [
        "El Encargado tratará los datos personales necesarios para prestar al Responsable el servicio de gestión de reservas descrito en las Condiciones del servicio: recibir y gestionar reservas, enviar las comunicaciones de servicio (confirmaciones, recordatorios, reconfirmaciones), gestionar la sala y la ficha de los clientes, cobrar depósitos o garantías, enviar las campañas que el Responsable decida y elaborar estadísticas para el Responsable.",
        "Los tratamientos consisten en: recogida, registro, organización, conservación, consulta, modificación, comunicación por transmisión a los subencargados indicados, supresión y destrucción.",
        "El contrato dura mientras el Responsable use el servicio. Al terminar, se aplica el apartado 8.",
      ],
    },
    {
      h: "3. Datos y personas interesadas",
      blocks: [
        {
          list: [
            "Clientes y personas que reservan: nombre y apellidos, email, teléfono, idioma, fecha y hora de la reserva, número de personas, ocasión, notas, historial de visitas, etiquetas, preferencias y consentimientos de comunicaciones comerciales.",
            "Alergias e intolerancias alimentarias, que el cliente facilita voluntariamente y que pueden constituir datos de salud (artículo 9 del RGPD). Solo se tratan para preparar la visita con seguridad.",
            "Datos de pago: solo la referencia de la operación; los datos de tarjeta los trata directamente Stripe.",
            "Personal del Responsable: nombre, email, rol y registro de accesos.",
          ],
        },
      ],
    },
    {
      h: "4. Obligaciones del Encargado",
      blocks: [
        {
          list: [
            "Tratar los datos solo para prestar el servicio y siguiendo las instrucciones documentadas del Responsable, que son este contrato y la configuración que realiza en el panel. Si considera que una instrucción infringe la normativa, le informará de inmediato.",
            "No usar los datos para fines propios ni comunicarlos a terceros, salvo a los subencargados autorizados o por obligación legal.",
            "Garantizar que las personas autorizadas a tratar los datos se han comprometido a mantener su confidencialidad.",
            "Aplicar las medidas de seguridad del artículo 32 del RGPD: cifrado en tránsito (HTTPS), contraseñas cifradas, control de acceso por roles, separación de los datos de cada restaurante, copias de seguridad y registro de eventos de seguridad.",
            "Ayudar al Responsable a atender los derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad, con herramientas en el panel (ficha, exportación y supresión de clientes). Si un interesado se dirige al Encargado, le trasladará la petición sin dilación.",
            "Notificar al Responsable, sin dilación indebida y en todo caso en un plazo máximo de 48 horas, las violaciones de seguridad de los datos de las que tenga conocimiento, con la información disponible para documentarlas y comunicarlas.",
            "Ayudar al Responsable, cuando proceda, en las evaluaciones de impacto y consultas previas.",
            "Poner a disposición del Responsable la información necesaria para demostrar el cumplimiento de este contrato y permitir auditorías razonables, con preaviso y a cargo del Responsable.",
            "Llevar el registro de actividades de tratamiento que realiza por cuenta del Responsable.",
          ],
        },
      ],
    },
    {
      h: "5. Obligaciones del Responsable",
      blocks: [
        {
          list: [
            "Disponer de una base jurídica para el tratamiento e informar a sus clientes (el widget enlaza una política de privacidad que lo identifica como responsable).",
            "Obtener el consentimiento para las comunicaciones comerciales (el widget y las importaciones lo registran) y respetar las bajas.",
            "Introducir solo los datos necesarios y velar por que su equipo haga un uso correcto del servicio.",
          ],
        },
      ],
    },
    {
      h: "6. Subencargados",
      blocks: [
        "El Responsable autoriza de forma general al Encargado a recurrir a los siguientes subencargados, necesarios para prestar el servicio:",
        {
          list: [
            "Alojamiento de los servidores y de las copias de seguridad: {{hosting}}.",
            "Envío de emails: Resend (Resend, Inc.), con envío desde la región de la Unión Europea.",
            "Pagos con tarjeta, si el Responsable activa depósitos o garantías: Stripe Payments Europe, Ltd.",
            "SMS y WhatsApp, si el Responsable hace campañas por estos canales: Twilio Ireland Ltd.",
            "Asistente de reservas con inteligencia artificial, solo si el Responsable lo activa: el proveedor de modelos indicado en el panel.",
          ],
        },
        "El Encargado informará al Responsable de cualquier cambio de subencargados con al menos quince días de antelación; el Responsable podrá oponerse y, si no hay alternativa, resolver el contrato. El Encargado impondrá a cada subencargado las mismas obligaciones de protección de datos.",
      ],
    },
    {
      h: "7. Transferencias internacionales",
      blocks: [
        "Si algún subencargado trata datos fuera del Espacio Económico Europeo, la transferencia se hará con garantías adecuadas: decisión de adecuación (como el Marco de privacidad de datos UE-EE. UU., si el proveedor está adherido) o cláusulas contractuales tipo de la Comisión Europea.",
      ],
    },
    {
      h: "8. Fin de la prestación",
      blocks: [
        "Al terminar el servicio, el Responsable puede exportar los datos durante treinta días. Después, el Encargado los suprimirá, copias incluidas, en un plazo máximo de noventa días (el tiempo de rotación de las copias de seguridad), salvo los que deba conservar bloqueados por obligación legal mientras puedan derivarse responsabilidades.",
      ],
    },
    {
      h: "9. Contacto",
      blocks: [
        "Para cualquier cuestión sobre este contrato o sobre protección de datos: {{email}}. Versión del contrato: {{version}}.",
      ],
    },
  ],
};

export function privacy(venue: boolean): LegalDoc {
  if (venue) {
    return {
      title: "Política de privacidad",
      description: "Cómo trata tus datos el restaurante en el que reservas.",
      sections: [
        {
          h: "Responsable del tratamiento",
          blocks: [
            "El responsable de tus datos es {{venue}}{{venueDetails}}. Taula Plena ({{holder}}) presta el servicio de reservas y actúa como encargado del tratamiento por cuenta del restaurante.",
          ],
        },
        {
          h: "Qué datos tratamos y para qué",
          blocks: [
            {
              list: [
                "Gestionar tu reserva: nombre, email, teléfono, número de comensales, fecha, alergias, ocasión y notas. Base legal: la ejecución de la reserva que solicitas.",
                "Avisos de la reserva: confirmación, recordatorio, reconfirmación y cambios por email, SMS o WhatsApp. Base legal: la ejecución de la reserva.",
                "Alergias e intolerancias: solo para preparar tu visita con seguridad. Nos las facilitas voluntariamente y con tu consentimiento explícito.",
                "Comunicaciones comerciales (novedades, ofertas, eventos): solo si marcas la casilla correspondiente. Base legal: tu consentimiento, que puedes retirar en cualquier momento.",
                "Pagos y garantías: si la reserva requiere depósito o tarjeta en garantía, el pago lo procesa Stripe; no guardamos los datos de tu tarjeta.",
              ],
            },
          ],
        },
        {
          h: "Conservación",
          blocks: [
            "Conservamos los datos de la reserva mientras seas cliente del restaurante y durante los plazos legales aplicables. Los datos de comunicaciones comerciales, hasta que retires tu consentimiento.",
          ],
        },
        {
          h: "Destinatarios",
          blocks: [
            "No cedemos tus datos a terceros salvo obligación legal. Usamos proveedores que tratan datos por cuenta del restaurante (alojamiento, envío de emails y mensajes, pagos) con las garantías que exige el RGPD.",
          ],
        },
        {
          h: "Tus derechos",
          blocks: [
            "Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad, y retirar tu consentimiento, dirigiéndote a {{venue}}. Cada email comercial incluye un enlace para darte de baja. También puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es) o la Autoridad Catalana de Protección de Datos (apdcat.gencat.cat).",
          ],
        },
      ],
    };
  }
  return {
    title: "Política de privacidad",
    description: "Cómo trata Taula Plena los datos personales.",
    sections: [
      {
        h: "1. Quiénes somos",
        blocks: [
          "Taula Plena es titularidad de {{holder}} (NIF {{nif}}, domicilio en {{address}}). Para cualquier cuestión sobre privacidad, escribe a {{email}}.",
          "Esta política explica cómo tratamos los datos como responsables (visitantes de la web, personas que nos contactan y usuarios de las cuentas de los restaurantes) y cómo los tratamos como encargados cuando reservas en un restaurante que usa Taula Plena.",
        ],
      },
      {
        h: "2. Formulario de contacto",
        blocks: [
          "Tratamos el nombre, el restaurante, el email, el teléfono (opcional) y el mensaje para responderte y, si lo pides, prepararte una propuesta. Base legal: tu consentimiento al enviar el formulario y las medidas precontractuales que solicitas. Conservamos el mensaje el tiempo necesario para atenderte y, como máximo, un año si no hay relación comercial.",
        ],
      },
      {
        h: "3. Cuentas de los restaurantes",
        blocks: [
          "De los usuarios del panel tratamos el nombre, el email, la contraseña cifrada o la vinculación con Google, el rol en el equipo y los registros de acceso y seguridad. Finalidades: prestar el servicio, mantener la seguridad de la cuenta, enviar comunicaciones de servicio (verificación, recuperación de contraseña, invitaciones) y facturar. Base legal: la ejecución del contrato y, para la seguridad, el interés legítimo. Conservamos los datos mientras la cuenta esté activa y, después, durante los plazos legales.",
          "También guardamos la fecha y la versión de las condiciones y del contrato de encargo aceptados en el alta, como prueba de la aceptación.",
        ],
      },
      {
        h: "4. Si has reservado en un restaurante",
        blocks: [
          "El responsable de los datos de tu reserva es el restaurante. Taula Plena los trata por su cuenta como encargado, según el contrato de encargo que firmamos con cada restaurante. La política de privacidad del restaurante se enlaza desde el formulario de reserva. Para ejercer tus derechos, dirígete al restaurante; si nos escribes a nosotros, le haremos llegar la petición.",
        ],
      },
      {
        h: "5. Destinatarios y proveedores",
        blocks: [
          "No vendemos ni cedemos datos. Usamos proveedores que los tratan por nuestra cuenta: alojamiento ({{hosting}}), envío de emails (Resend), pagos (Stripe), SMS y WhatsApp (Twilio) e inicio de sesión con Google (Google Ireland Ltd.), con contratos de encargo y, si hace falta, cláusulas contractuales tipo para transferencias internacionales.",
        ],
      },
      {
        h: "6. Cookies",
        blocks: [
          "Solo usamos cookies técnicas necesarias para la sesión y la seguridad. No usamos cookies publicitarias ni de analítica de terceros.",
        ],
      },
      {
        h: "7. Tus derechos",
        blocks: [
          "Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad, y retirar tu consentimiento, escribiendo a {{email}}. Si crees que no hemos atendido bien tu petición, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es) o la Autoridad Catalana de Protección de Datos (apdcat.gencat.cat).",
        ],
      },
    ],
  };
}
