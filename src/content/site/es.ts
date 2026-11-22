import type { SiteDictionary } from "./types";

export const es: SiteDictionary = {
  meta: {
    title: "Taula Plena · Reservas directas sin comisiones para restaurantes",
    description:
      "El sistema de reservas que llena el comedor y frena los no-shows: widget propio sin comisiones, recordatorios y reconfirmación, garantía con tarjeta y la sala en vivo. Pruébalo gratis.",
    ogAlt: "Taula Plena: el comedor lleno y sin no-shows",
  },
  skipToContent: "Saltar al contenido",
  nav: {
    label: "Navegación principal",
    features: "Funcionalidades",
    how: "Cómo funciona",
    pricing: "Precios",
    faq: "Preguntas",
    contact: "Contacto",
    login: "Acceder",
    cta: "Pruébalo gratis",
    language: "Idioma",
  },
  hero: {
    eyebrow: "Reservas para restaurantes · Hecho en Cataluña",
    title: "El comedor lleno.",
    titleAccent: "Las sillas, ocupadas.",
    lead: "Taula Plena es el sistema de reservas que trabaja para tu restaurante, no para una plataforma: reservas directas desde tu web sin comisiones, recordatorios que frenan los no-shows y la sala bajo control desde el móvil.",
    ctaPrimary: "Pruébalo gratis",
    ctaSecondary: "Ver cómo funciona",
    trust: ["0 € de comisión por reserva", "Alta en 5 minutos", "Sin permanencia"],
  },
  mock: {
    ariaLabel:
      "Ejemplo del panel de Taula Plena: servicio de mediodía con reservas, alergias y mapa de sala, y el widget de reservas en el móvil",
    panelTitle: "Servicio de mediodía",
    today: "Hoy",
    covers: "Cubiertos",
    reservations: "Reservas",
    noShows: "No-shows",
    reconfirmed: "Reconfirmada",
    allergy: "Alergia: gluten",
    regular: "Cliente habitual",
    deposit: "Garantía con tarjeta",
    terrace: "Terraza",
    room: "Sala",
    widgetTitle: "Reserva mesa",
    widgetGuests: "2 personas · sábado",
    widgetCta: "Confirmar reserva",
    zeroCommission: "Reserva directa · 0 € de comisión",
  },
  problems: {
    kicker: "El día a día",
    title: "Sabemos dónde duele. Por eso lo hemos resuelto.",
    lead: "Llevar un restaurante ya es lo bastante intenso como para que las reservas sean otro quebradero de cabeza.",
    before: "Antes",
    after: "Con Taula Plena",
    items: [
      {
        problem: "Pagas una comisión por cada cliente que ya te había encontrado.",
        title: "Comisiones de plataformas",
        solution:
          "El widget es tuyo: en la web, en Instagram y en Google Maps. Cada reserva llega directa y sin comisión, y el cliente es tuyo.",
      },
      {
        problem: "Mesas vacías a las nueve de la noche y nadie que avise.",
        title: "No-shows",
        solution:
          "Recordatorios automáticos, reconfirmación con un clic y, cuando hace falta, depósito o tarjeta en garantía. Quien no viene, avisa.",
      },
      {
        problem: "El teléfono suena en pleno servicio y la agenda es de papel.",
        title: "El teléfono que no para",
        solution:
          "El 24/7 lo hace el widget: horas reales, al momento, a cualquier hora. El equipo atiende la sala, no el teléfono.",
      },
      {
        problem: "¿Quién se sienta en la 12? ¿Era alérgico? ¿Ya había venido?",
        title: "Sala desordenada",
        solution:
          "Mapa de sala en vivo, ficha de cada cliente con alergias e historial, y todo el equipo viendo lo mismo desde el móvil.",
      },
    ],
  },
  features: {
    kicker: "Funcionalidades",
    title: "Todo lo que necesitas para llenar la sala. Nada que no uses.",
    lead: "Funcionalidades reales, en marcha hoy. Lo que aún no está, lo decimos.",
    soon: "Próximamente",
    items: [
      {
        title: "Widget propio, sin comisiones",
        desc: "El cliente elige día y personas y ve las horas libres directamente (13:00, 13:15…). Con tus colores y en catalán, castellano o inglés. Se inserta en tu web con una línea.",
      },
      {
        title: "Recordatorios y reconfirmación",
        desc: "Confirmación, recordatorio y petición de reconfirmación por email, con plantillas editables. El cliente gestiona o cancela la reserva desde un enlace.",
      },
      {
        title: "Depósitos y garantía con tarjeta",
        desc: "Para grupos, fechas especiales o todos los servicios: cobra un depósito o pide la tarjeta en garantía. Pagos seguros con Stripe.",
      },
      {
        title: "Mapa de sala en vivo y editor",
        desc: "Dibuja la sala y la terraza, combina mesas y sigue el servicio en directo: quién llega, quién se sienta, qué mesa se libera.",
      },
      {
        title: "CRM 360º",
        desc: "Ficha de cada cliente con historial, alergias, preferencias y notas. Etiquetas automáticas (habitual, VIP, riesgo de no-show) y fusión de duplicados.",
      },
      {
        title: "Campañas con consentimiento",
        desc: "Envía novedades por email, SMS o WhatsApp solo a quien lo ha aceptado, con baja en un clic. El RGPD, de serie.",
      },
      {
        title: "Analítica",
        desc: "Cubiertos, reservas por canal, no-shows y ocupación por franja. Compara periodos y expórtalo a CSV.",
      },
      {
        title: "Equipo con roles",
        desc: "Invita al equipo y decide quién hace qué: propietario, encargado o sala (solo consulta). Avisos en el móvil cuando entra una reserva.",
      },
      {
        title: "Alta en 5 minutos",
        desc: "Un asistente te guía: horarios, turnos, mesas y widget. Al terminar, ya puedes recibir reservas.",
      },
      {
        title: "Acceso con Google",
        desc: "Entra con tu cuenta de Google o con email y contraseña. Sin contraseñas nuevas que recordar.",
      },
      {
        title: "Aparece en Google",
        desc: "Botón «Reservar» en tu perfil de Google (Reserve with Google) para recibir reservas desde la búsqueda y Maps.",
        soon: true,
      },
      {
        title: "Integraciones y API",
        desc: "Conecta Taula Plena con tu TPV y tus herramientas, y automatiza con webhooks.",
        soon: true,
      },
    ],
  },
  how: {
    kicker: "Cómo funciona",
    title: "De cero a reservas en tres pasos",
    lead: "Sin instalaciones, sin formaciones eternas y sin llamar a nadie.",
    steps: [
      {
        title: "Da de alta tu restaurante",
        desc: "Crea la cuenta y el asistente te pide lo básico: horarios, turnos, capacidad y mesas. Cinco minutos.",
      },
      {
        title: "Personaliza el widget",
        desc: "Colores, idioma, normas de reserva, depósitos. Pégalo en tu web, en Instagram o en Google Maps.",
      },
      {
        title: "Recibe reservas",
        desc: "Las reservas entran solas, los recordatorios salen solos y tú lo ves todo en el panel, también desde el móvil.",
      },
    ],
    cta: "Empieza ahora, es gratis",
  },
  pricing: {
    kicker: "Precios",
    title: "Claros y sin sorpresas",
    lead: "Empieza gratis y, si te convence, hablamos de un plan a la medida de tu restaurante.",
    plans: [
      {
        name: "Prueba gratuita",
        desc: "Todas las funcionalidades para que lo pruebes con reservas reales.",
        bullets: [
          "Widget de reservas y panel completo",
          "Recordatorios, reconfirmación y CRM",
          "Sin tarjeta para empezar",
          "Sin permanencia",
        ],
        cta: "Pruébalo gratis",
        href: "signup",
        highlight: true,
        badge: "Recomendado",
      },
      {
        name: "Habla con nosotros",
        desc: "Grupos, varios locales o necesidades especiales.",
        bullets: [
          "Te ayudamos a migrar clientes y reservas",
          "Configuración de sala y widget contigo",
          "Formación al equipo",
          "Atención directa",
        ],
        cta: "Habla con nosotros",
        href: "contact",
      },
    ],
    note: "Sin comisiones por reserva, nunca: pagas por el servicio, no por cada cliente que te llega.",
  },
  faq: {
    kicker: "Preguntas frecuentes",
    title: "Lo que nos preguntan a menudo",
    items: [
      {
        q: "¿Hace falta tarjeta para probarlo?",
        a: "No. Creas la cuenta, configuras el restaurante y empiezas a recibir reservas sin dejar ningún dato de pago.",
      },
      {
        q: "¿De quién son los datos de los clientes?",
        a: "Tuyos. El restaurante es el responsable del tratamiento y Taula Plena el encargado: solo tratamos los datos para prestarte el servicio, lo firmamos en un contrato de encargo (RGPD, art. 28) y puedes exportarlos cuando quieras.",
      },
      {
        q: "¿Puedo importar los clientes que ya tengo?",
        a: "Sí. Puedes importar un CSV con nombre, email, teléfono, alergias y consentimientos, y el sistema detecta duplicados. Si quieres, te ayudamos con la migración.",
      },
      {
        q: "¿Funciona en el móvil?",
        a: "Sí. El panel está pensado para móvil y tableta, se puede instalar como una app y te avisa cuando entra una reserva nueva.",
      },
      {
        q: "¿Puedo poner el widget en mi web?",
        a: "Sí, con una línea de código o con un enlace directo. También en Instagram, en WhatsApp o en tu perfil de Google Maps.",
      },
      {
        q: "¿Cómo reduce los no-shows?",
        a: "Con recordatorios automáticos, una petición de reconfirmación antes del servicio y, si quieres, un depósito o la tarjeta en garantía para las reservas que elijas.",
      },
      {
        q: "¿Cobráis comisión por reserva?",
        a: "No. Ni por las reservas del widget ni por las que introduces tú. Pagas por el servicio, no por cada cliente.",
      },
      {
        q: "¿Hay permanencia?",
        a: "No. Puedes darte de baja cuando quieras y llevarte tus datos.",
      },
      {
        q: "¿En qué idiomas reservan los clientes?",
        a: "El widget está en catalán, castellano e inglés, y usa el idioma que hayas configurado o el que pida el cliente.",
      },
      {
        q: "¿Puedo usar Taula Plena si ya tengo otra plataforma?",
        a: "Sí. Muchas casas empiezan poniendo el widget en la web y dejan el resto de canales como están. Poco a poco, la reserva directa gana peso.",
      },
    ],
  },
  contact: {
    kicker: "Contacto",
    title: "Hablemos de tu restaurante",
    lead: "Cuéntanos cómo trabajas y te responderemos en menos de un día laborable. Sin llamadas comerciales si no las pides.",
    direct: "¿Prefieres empezar por tu cuenta? Créala en cinco minutos.",
    name: "Nombre",
    venue: "Restaurante",
    email: "Email",
    phone: "Teléfono",
    message: "Mensaje",
    messagePlaceholder: "Cuántas plazas tenéis, cómo gestionáis ahora las reservas, qué os gustaría mejorar…",
    optional: "opcional",
    privacy: "Al enviar aceptas que tratemos estos datos para responderte, según la",
    privacyLink: "política de privacidad",
    submit: "Enviar mensaje",
    sending: "Enviando…",
    successTitle: "¡Mensaje recibido!",
    success: "Gracias. Te responderemos a tu email en menos de un día laborable.",
    honeypot: "Deja este campo en blanco",
    errors: {
      name: "Escribe tu nombre.",
      venue: "Escribe el nombre del restaurante.",
      email: "El email no es válido.",
      phone: "El teléfono no es válido.",
      message: "Cuéntanos un poco más (mínimo 10 caracteres).",
      rateLimited: "Has enviado demasiados mensajes seguidos. Vuelve a intentarlo dentro de un rato.",
      generic: "No se ha podido enviar el mensaje. Vuelve a intentarlo.",
    },
  },
  footer: {
    tagline: "Reservas directas, sin comisiones y sin no-shows.",
    product: "Producto",
    legal: "Legal",
    access: "Acceder",
    explore: "Explora restaurantes",
    help: "Ayuda",
    signup: "Crear cuenta",
    contact: "Contacto",
    legalNotice: "Aviso legal",
    terms: "Condiciones del servicio",
    dpa: "Encargo del tratamiento",
    privacy: "Privacidad",
    rights: "Todos los derechos reservados.",
  },
};
