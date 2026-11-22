import type { HelpLanguagePack } from "./types";

/** Centro de ayuda en castellano. Los nombres de botones son los del panel. */
export const es: HelpLanguagePack = {
  chrome: {
    basePath: "ayuda",
    metaTitle: "Centro de ayuda",
    metaDescription:
      "Guías paso a paso para usar Taula Plena: alta, horarios, widget, reservas del día, mapa de sala, clientes, campañas y equipo.",
    kicker: "Centro de ayuda",
    title: "¿En qué te ayudamos?",
    lead: "Guías cortas y prácticas para poner en marcha tu restaurante y trabajar cada día con Taula Plena.",
    searchLabel: "Buscar en la ayuda",
    searchPlaceholder: "Ej.: festivo, QR, depósito, alergias…",
    searchEmpty: "No hemos encontrado ninguna guía. Prueba con otra palabra o escríbenos.",
    searchClear: "Borrar la búsqueda",
    searchResults: (n) => (n === 1 ? "1 guía" : `${n} guías`),
    panelNote: "Los nombres de botones y pantallas aparecen en **negrita**, tal como los verás en el panel.",
    categories: [
      { id: "start", title: "Empezar", description: "Alta, asistente y tu cuenta." },
      { id: "setup", title: "Configurar el restaurante", description: "Horarios, reglas, políticas y widget." },
      { id: "service", title: "Día a día en sala", description: "Reservas del día, vista Host y mapa de sala." },
      { id: "customers", title: "Clientes y comunicaciones", description: "CRM, emails y campañas." },
      { id: "business", title: "Equipo y negocio", description: "Roles, invitaciones y analítica." },
      { id: "support", title: "Soporte", description: "Preguntas frecuentes y contacto." },
    ],
    breadcrumbHome: "Ayuda",
    whoCan: "Quién puede hacerlo",
    roleNames: { owner: "Propietario", manager: "Encargado", host: "Sala (host)" },
    purpose: "Para qué sirve",
    tips: "Consejos",
    related: "Guías relacionadas",
    onThisPage: "En esta guía",
    openPanel: "Abrir en el panel",
    stillStuck: "¿Sigues con dudas?",
    stillStuckBody: "Escríbenos y te respondemos en menos de un día laborable.",
    contactCta: "Contacta con nosotros",
    writeUs: "O escribe a",
    backToHelp: "Volver a la ayuda",
    readTime: (min) => `${min} min de lectura`,
  },
  guides: [
    {
      id: "getting-started",
      slug: "primeros-pasos",
      category: "start",
      title: "Primeros pasos: alta, email y asistente",
      description: "Crea la cuenta, confirma tu email, completa el asistente de 6 pasos y la lista «Primeros pasos».",
      roles: ["owner"],
      rolesNote: "La lista «Primeros pasos» también la ven los encargados.",
      purpose:
        "Tener tu restaurante recibiendo reservas en unos minutos: ficha, turnos, sala, reglas y widget, con todo lo necesario para pegarlo en tu web.",
      sections: [
        {
          id: "alta",
          h: "1. Crea tu cuenta",
          blocks: [
            {
              steps: [
                "En la web de Taula Plena pulsa **Pruébalo gratis**.",
                "Elige **Registrarme con Google** o rellena **Tu nombre**, **Nombre del local**, **Email** y **Contraseña** (mínimo 8 caracteres).",
                "Marca la casilla «Acepto las condiciones del servicio y el contrato de encargo del tratamiento». Es obligatoria, también para entrar con Google.",
                "Pulsa **Crear cuenta**. Entrarás directamente en el asistente.",
              ],
            },
            "No hace falta tarjeta para empezar.",
          ],
        },
        {
          id: "email",
          h: "2. Confirma tu email",
          blocks: [
            {
              steps: [
                "Abre el correo que te hemos enviado y pulsa el enlace. Verás «Email confirmado».",
                "Si no te llega, mira en spam. En el panel, pulsa **Reenviar email** en el aviso amarillo **Confirma tu email**.",
              ],
            },
            { note: "El enlace caduca a las 24 horas. Mientras no confirmes, no podrás invitar a tu equipo ni lanzar campañas." },
            "Si te registraste con Google, el email ya queda confirmado.",
          ],
        },
        {
          id: "asistente",
          h: "3. El asistente de 6 pasos",
          blocks: [
            {
              steps: [
                "**Tu local**: busca tu restaurante en Google para traer dirección, teléfono, fotos y horarios. Si no aparece, pulsa «Dalo de alta a mano» y rellena **Datos básicos**.",
                "**Datos y turnos**: revisa la ficha (dirección, teléfono, web, descripción), el tipo de cocina y de local, el precio medio, las fotos (la primera es la portada) y los turnos de comida y cena que te proponemos.",
                "**Sala**: elige **Tengo mesas** (recomendado) o **Solo aforo**. Con mesas, indica cuántas tienes y de cuántas plazas, o empieza con una plantilla, y pulsa **Crear mi sala**.",
                "**Reglas**: cuánto dura una reserva, antelación mínima, hasta cuándo se puede reservar, grupo máximo online y si quieres **Revisar cada reserva antes de confirmarla**.",
                "**Widget**: elige el color principal y sube tu logo. Pulsa **Guardar y terminar**.",
                "**¡Listo!**: copia tu enlace de reservas, el código para tu web, descarga el QR y sigue los pasos para el botón «Reservar» de Google. Pulsa **Ir a mi panel**.",
              ],
            },
            "Puedes salir cuando quieras con **Terminar más tarde**. En el **Resumen** verás «Termina de configurar tu restaurante» con el botón **Continuar** para seguir donde lo dejaste.",
          ],
        },
        {
          id: "checklist",
          h: "4. La lista «Primeros pasos»",
          blocks: [
            "En el **Resumen** del panel aparece la lista **Primeros pasos** con seis tareas:",
            {
              list: [
                "**Completa el perfil**: descripción, foto, cocina, dirección y precio.",
                "**Configura el plano de sala**: coloca tus mesas.",
                "**Invita a tu equipo**.",
                "**Haz una reserva de prueba** desde tu propio widget.",
                "**Conecta tu web**: pega el botón de reservas en tu web y en Google.",
                "**Activa las comunicaciones**: revisa los emails al cliente.",
              ],
            },
            "Casi todas se marcan solas. «Conecta tu web» y «Activa las comunicaciones» se marcan con **Ya está hecho**.",
            "Para ver cómo queda el panel con movimiento, pulsa **Rellenar con reservas de prueba**. Sus emails son ficticios (@demo.invalid) y nunca se les envía nada. Cuando quieras, **Borrar datos de ejemplo**.",
            "Puedes ocultar la lista con la ✕. Para recuperarla: **Mi cuenta** → **Volver a mostrar Primeros pasos**.",
          ],
        },
      ],
      tips: [
        "Haz la reserva de prueba con tu móvil, como un cliente: así ves los emails que reciben.",
        "Todo lo del asistente se puede cambiar después en **Ajustes**.",
      ],
      related: ["schedules", "widget", "team"],
      keywords: ["registro", "registrarse", "crear cuenta", "onboarding", "verificar", "confirmar email", "checklist", "datos de ejemplo"],
    },
    {
      id: "account",
      slug: "cuenta",
      category: "start",
      title: "Tu cuenta: contraseña, Google y notificaciones",
      description: "Cambia la contraseña, vincula Google y activa los avisos push en el móvil instalando el panel como app.",
      roles: ["owner", "manager", "host"],
      purpose: "Gestionar cómo entras al panel y recibir un aviso en el móvil cuando entra o cambia una reserva.",
      sections: [
        {
          id: "contrasena",
          h: "Cambiar o crear la contraseña",
          blocks: [
            {
              steps: [
                "Abre el menú de usuario (tu inicial, arriba a la derecha) → **Mi cuenta**.",
                "En **Cambiar contraseña**, escribe la **Contraseña actual**, la **Nueva contraseña** y repítela.",
                "Pulsa **Cambiar contraseña**. Se cerrarán tus sesiones en otros dispositivos.",
              ],
            },
            "Si entras solo con Google, verás **Crear contraseña** para poder entrar también con tu email.",
            "¿La has olvidado? En la pantalla de acceso pulsa **¿Has olvidado tu contraseña?** y te enviaremos un enlace.",
          ],
        },
        {
          id: "google",
          h: "Entrar con Google",
          blocks: [
            {
              steps: [
                "En **Mi cuenta** → **Inicio de sesión con Google**, pulsa **Vincular cuenta de Google**.",
                "Elige tu cuenta de Google. A partir de ahora entrarás con un clic.",
              ],
            },
            "Para **Desvincular** Google necesitas tener antes una contraseña.",
          ],
        },
        {
          id: "push",
          h: "Notificaciones push en el móvil",
          blocks: [
            {
              steps: [
                "Abre el panel en el navegador del móvil.",
                "Instálalo como app. En iPhone/iPad: **Compartir** → **Añadir a pantalla de inicio** y ábrelo desde el icono (en iPhone las notificaciones solo funcionan así). En Android, el navegador ofrece «Instalar app» o «Añadir a pantalla de inicio».",
                "Pulsa el botón de la campana de la cabecera → **Activar en este dispositivo** y acepta el permiso.",
                "En **Avisarme de** elige qué quieres recibir: **Nuevas reservas**, **Cancelaciones del cliente**, **Solicitudes pendientes de validar** y **Modificaciones**.",
                "Comprueba que funciona con **Enviar prueba**.",
              ],
            },
            { note: "Si pone «Bloqueadas», permite las notificaciones para este sitio en los ajustes del navegador o del teléfono." },
          ],
        },
      ],
      tips: [
        "Activa las notificaciones en cada dispositivo que uses (móvil, tableta de sala…): se guardan por dispositivo.",
      ],
      related: ["team", "reservations"],
      keywords: ["password", "contraseña olvidada", "login", "acceso", "push", "avisos", "app", "pwa", "iphone", "android", "instalar"],
    },
    {
      id: "schedules",
      slug: "horarios-turnos-excepciones",
      category: "setup",
      title: "Horarios, turnos y excepciones",
      description: "Define tus turnos (comida, cena…) y marca cierres, festivos, horarios especiales, eventos y bloqueos de franja.",
      roles: ["owner", "manager"],
      rolesNote: "Sala (host) ve los horarios en solo lectura.",
      purpose:
        "Decidir en qué días y horas se puede reservar. La semana tipo se repite; las excepciones cambian solo un día concreto.",
      sections: [
        {
          id: "turnos",
          h: "Crear y editar turnos",
          blocks: [
            {
              steps: [
                "Ve a [Ajustes › Horarios y turnos](/dashboard/settings/schedules).",
                "En **Semana tipo**, junto a «Añadir servicio:», pulsa **Comida**, **Cena**, **Brunch** o **Personalizado**.",
                "En la ficha del servicio, ajusta **Nombre**, **Duración por defecto (min)**, **Intervalo entre horas** y el color.",
                "En **Franjas por día**, marca los días abiertos y pon **Desde**, **Hasta** y, si quieres, **Última reserva** (vacío = automática). **Copiar a todos** repite el horario de un día en toda la semana.",
                "Pulsa **Guardar servicio**.",
              ],
            },
            "Con el interruptor **Servicio activo** dejas de ofrecer un turno sin perder su configuración. Las flechas cambian el orden en que aparecen.",
          ],
        },
        {
          id: "excepciones",
          h: "Cierres, festivos y días especiales",
          blocks: [
            {
              steps: [
                "En el **Calendario de excepciones**, toca el día.",
                "Pulsa **+ Excepción** y elige el **Tipo**: **Cierre**, **Festivo**, **Horario especial** o **Evento**.",
                "En **Afecta a**, deja **Todos los servicios** o elige uno (p. ej. cerrar solo la cena).",
                "Escribe el **Motivo** (lo verá el equipo). Para «Horario especial» y «Evento» indica **Desde**, **Hasta** y **Últ. reserva**.",
                "En un **Evento** puedes activar **Cerrar reservas online**: solo el equipo podrá reservar ese día.",
                "Pulsa **Guardar**.",
              ],
            },
            { note: "Las excepciones mandan sobre la semana tipo solo ese día. Las reservas que ya existían no se cancelan solas: revísalas en **Reservas**." },
          ],
        },
        {
          id: "bloqueos",
          h: "Bloquear una franja",
          blocks: [
            "Para cortar las reservas en un tramo concreto (p. ej. de 21:00 a 22:00 por un grupo grande):",
            {
              steps: [
                "Toca el día en el calendario y pulsa **+ Bloquear franja**.",
                "Indica **Desde**, **Hasta**, el **Servicio** (o **Todos**) y el **Motivo**.",
                "Pulsa **Bloquear**. Para quitarlo, usa la papelera del bloqueo.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Marca los festivos del año de una vez al principio de temporada.",
        "Si un turno empieza a las 20:00 pero la cocina cierra a las 23:00, pon la **Última reserva** a las 22:30.",
      ],
      related: ["availability", "reservations"],
      keywords: ["horario", "servicios", "comida", "cena", "cerrado", "vacaciones", "navidad", "festivo", "evento privado", "bloqueo"],
    },
    {
      id: "availability",
      slug: "reglas-disponibilidad",
      category: "setup",
      title: "Reglas de disponibilidad y lista de espera",
      description: "Aforo, duración por grupo, antelación, máximo online, control de entradas, mesas para walk-in y lista de espera.",
      roles: ["owner", "manager"],
      rolesNote: "Sala (host) ve las reglas en solo lectura.",
      purpose:
        "Que nunca entren más reservas de las que puedes atender y que cocina no se sature, guardando sitio para quien llega sin reserva.",
      sections: [
        {
          id: "aforo",
          h: "Aforo del local",
          blocks: [
            {
              steps: [
                "Ve a [Ajustes › Disponibilidad y reglas](/dashboard/settings/availability).",
                "En **Cómo se controla el aforo** elige **Por mesas** (asigna mesa automáticamente con tu plano de sala) o **Por cubiertos (simple)**.",
                "Revisa **Aforo total (cubiertos)**, **Máx. comensales por reserva**, **Intervalo entre horas del local** y **Margen entre reservas (min)**, el tiempo para recoger y montar la mesa.",
              ],
            },
          ],
        },
        {
          id: "duracion",
          h: "Duración según el tamaño del grupo",
          blocks: [
            "Los grupos grandes ocupan la mesa más tiempo. En **Duración según tamaño del grupo** pulsa **Añadir tramo** e indica **De**, **A** (vacío = «o más») personas y los **Minutos**. Ejemplo: de 1 a 2 → 90 min; de 7 o más → 150 min.",
            "Si un tamaño no encaja en ningún tramo, se usa la duración del servicio.",
          ],
        },
        {
          id: "online",
          h: "Reglas de la reserva online",
          blocks: [
            {
              list: [
                "**Antelación mínima**: evita reservas de última hora (p. ej. «2 horas»).",
                "**Antelación máxima (días)**: hasta cuándo se puede reservar en el calendario.",
                "**Máx. comensales online**: los grupos mayores verán tu teléfono para llamar.",
              ],
            },
            "Estas reglas solo afectan al widget, al marketplace y a los canales. Desde el panel, el equipo puede saltárselas.",
          ],
        },
        {
          id: "entradas",
          h: "Control de entradas por turno",
          blocks: [
            "En **Aforo por turno y control de entradas** limitas, para cada servicio, el **Aforo del turno (cubiertos)**, los **Cubiertos por franja** y las **Reservas por franja**. Vacío = sin límite.",
            "Ejemplo: con 12 cubiertos por franja, a las 21:00 no entrarán más de 12 personas aunque queden mesas libres. Solo afecta a las reservas online.",
          ],
        },
        {
          id: "walk-in",
          h: "Mesas guardadas para walk-in y teléfono",
          blocks: [
            "En **Reservado para walk-in y teléfono**:",
            {
              list: [
                "Con aforo **Por mesas**: desmarca las mesas que no quieres ofrecer online. Pasarán a «solo walk-in».",
                "Con aforo **Por cubiertos**: indica los **Cubiertos que no se ofrecen online**.",
              ],
            },
            "También puedes marcarlo mesa a mesa en el editor del mapa de sala con **Reservable online**.",
          ],
        },
        {
          id: "lista-espera",
          h: "Lista de espera",
          blocks: [
            "Activa **Lista de espera**. Cuando no haya hueco, el widget ofrecerá **Apuntarme a la lista de espera** con una hora preferida.",
            "Los datos del cliente quedan guardados en **Clientes**. De momento la lista no tiene una pantalla propia en el panel y el aviso de que se ha liberado una mesa lo da tu equipo.",
          ],
        },
        {
          id: "guardar",
          h: "Guardar",
          blocks: ["Pulsa **Guardar cambios** en la barra inferior. **Descartar** deshace lo que no hayas guardado."],
        },
      ],
      tips: [
        "Empieza con un control de entradas moderado y ajústalo tras un par de servicios mirando la **Analítica**.",
        "Guarda al menos una o dos mesas para walk-in si tienes mucho paso por la calle.",
      ],
      related: ["schedules", "floor-plan", "policies"],
      keywords: ["aforo", "capacidad", "cubiertos", "overbooking", "antelación", "grupo máximo", "duración", "franja", "walk-in", "lista de espera"],
    },
    {
      id: "policies",
      slug: "politicas-depositos",
      category: "setup",
      title: "Políticas, depósitos y tarjeta en garantía",
      description: "Cancelación gratuita, depósito por persona o tarjeta en garantía con Stripe, y las condiciones que acepta el cliente.",
      roles: ["owner", "manager"],
      purpose: "Reducir los no-shows y dejar claras tus condiciones antes de que el cliente confirme la reserva.",
      sections: [
        {
          id: "cancelacion",
          h: "Cancelación",
          blocks: [
            "En [Ajustes › Políticas y depósitos](/dashboard/settings/policies) indica **Cancelación gratuita hasta (horas antes)**. 0 = se puede cancelar en cualquier momento. Se muestra en el widget y en los emails.",
          ],
        },
        {
          id: "garantia",
          h: "Garantía de la reserva",
          blocks: [
            {
              steps: [
                "En **Garantía de la reserva** elige **Sin garantía**, **Tarjeta en garantía** o **Depósito por persona**.",
                "Con depósito: indica el **Depósito por persona (€)**. Se cobra al reservar y se descuenta de la cuenta.",
                "Con tarjeta: indica la **Penalización por no-show, por persona (€)**. La tarjeta se guarda con Stripe y solo se cobra si marcas la reserva como **No show**.",
                "En **¿Cuándo se pide?** elige **Todas las reservas**, **Solo grupos** (a partir de X personas) o **Solo fechas concretas** (p. ej. Nochevieja).",
                "Revisa la frase **Lo que verá el cliente** y pulsa **Guardar cambios**.",
              ],
            },
            { note: "Los pagos van con Stripe a través de Taula Plena. Si ves el aviso «Stripe no está configurado en este servidor», escríbenos antes de activar la garantía: sin Stripe, los clientes a los que se les pida no podrán terminar la reserva online." },
          ],
        },
        {
          id: "condiciones",
          h: "Condiciones de la reserva",
          blocks: [
            "En **Condiciones de la reserva** escribe el texto que el cliente debe leer y aceptar en el widget (máx. 2.000 caracteres). Déjalo vacío para no pedir aceptación.",
          ],
        },
        {
          id: "validacion",
          h: "Validar reservas a mano y solicitudes de grupo",
          blocks: [
            "Si prefieres aprobar cada reserva, o los grupos grandes, se configura en [Ajustes › Comunicaciones](/dashboard/settings/communications): consulta [Comunicaciones y campañas](guide:communications#validacion).",
          ],
        },
      ],
      tips: [
        "Pide garantía solo donde duele: grupos y fechas señaladas. En el día a día, los recordatorios y la reconfirmación suelen bastar.",
        "Explica el motivo en las condiciones («preparamos el producto para ti»): el cliente lo acepta mejor.",
      ],
      related: ["communications", "reservations", "widget"],
      keywords: ["no show", "no-show", "fianza", "señal", "prepago", "stripe", "tarjeta", "penalización", "cancelación", "condiciones"],
    },
    {
      id: "widget",
      slug: "widget",
      category: "setup",
      title: "Widget: personalizar e incrustar en tu web",
      description: "Colores, logo, idioma y datos que se piden; enlace directo, script, botón flotante, iframe y QR.",
      roles: ["owner", "manager"],
      purpose: "Que tus clientes reserven directamente, sin comisiones, desde tu web, Instagram, Google o una mesa con QR.",
      sections: [
        {
          id: "personalizar",
          h: "Personalizar el aspecto",
          blocks: [
            {
              steps: [
                "Ve a [Ajustes › Widget y canales](/dashboard/settings/widget).",
                "En **Apariencia**, elige una paleta (Clásico, Terracota, Oliva, Noche) o ajusta **Color principal**, **Texto de los botones**, **Fondo** y **Texto**.",
                "Elige la **Tipografía**, el **Redondeo de esquinas** y sube tu logo con **Subir logo**.",
                "Mira el resultado en **Vista previa en vivo** (escritorio o móvil) y pulsa **Guardar cambios**.",
              ],
            },
          ],
        },
        {
          id: "idiomas",
          h: "Idiomas y bienvenida",
          blocks: [
            "En **Idioma y bienvenida** elige el **Idioma por defecto**: Español, Català o English. El cliente puede cambiarlo, y tú puedes forzarlo añadiendo `?lang=es`, `?lang=ca` o `?lang=en` al enlace.",
            "El **Mensaje de bienvenida** (hasta 280 caracteres) aparece encima del formulario.",
          ],
        },
        {
          id: "datos",
          h: "Datos que se piden",
          blocks: [
            "Nombre y email siempre son obligatorios. Puedes activar **Teléfono obligatorio**, **Alergias e intolerancias**, **Ocasión**, **Notas para el restaurante** y **Código descuento**.",
          ],
        },
        {
          id: "incrustar",
          h: "Ponerlo en tu web y redes",
          blocks: [
            "En **Canales: añade el widget a tu web** cada opción tiene su botón **Copiar**:",
            {
              list: [
                "**Enlace directo**: para Instagram, WhatsApp, emails o Google Business.",
                "**Script (recomendado)**: pégalo en la página donde quieras el formulario (p. ej. «Reservas»). Se ajusta solo de alto.",
                "**Botón flotante**: escribe el **Texto del botón flotante** y pega el código antes de `</body>`. Sale un botón fijo en la esquina que abre el widget.",
                "**Iframe**: para webs que no permiten scripts (Wix, Squarespace…).",
                "**Código QR**: descárgalo en **PNG** o **SVG (imprenta)** para mesas, carta o escaparate.",
              ],
            },
            "Si tu web la lleva otra persona, envíale el código tal cual. Con **Abrir widget** ves la página de reservas real.",
          ],
        },
        {
          id: "google",
          h: "Botón «Reservar» en Google",
          blocks: [
            {
              steps: [
                "Copia el **Enlace directo**.",
                "Entra en business.google.com con la cuenta que gestiona tu ficha.",
                "Pulsa «Editar perfil» → «Más» → «Reservas» (o «Enlaces de reserva») y pega tu enlace.",
                "Guarda. Google puede tardar unos días en mostrar el botón.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Los códigos usan la configuración guardada: si cambias colores, no hace falta volver a pegarlos.",
        "Haz una reserva de prueba desde el móvil después de pegarlo.",
      ],
      related: ["getting-started", "availability", "policies"],
      keywords: ["incrustar", "embed", "web", "wordpress", "wix", "instagram", "qr", "botón", "iframe", "script", "idioma", "catalán", "inglés", "google maps"],
    },
    {
      id: "reservations",
      slug: "reservas-del-dia",
      category: "service",
      title: "Reservas del día: Resumen, Reservas y vista Host",
      description: "Cómo ver el servicio de hoy, las reservas recién entradas y las próximas, y cambiar el estado de cada reserva.",
      roles: ["owner", "manager", "host"],
      purpose: "Saber de un vistazo quién viene, qué falta por validar y llevar el servicio al día desde el móvil o la tableta.",
      sections: [
        {
          id: "resumen",
          h: "Resumen de hoy",
          blocks: [
            "Al entrar al panel verás el **Resumen**: la ocupación de cada servicio de hoy, **Próxima hora**, **Sentados ahora**, **Quedan hoy** y **Grupos por validar**.",
            "**Alertas** te avisa de sobreocupación, mesas asignadas dos veces, reservas sin mesa o sin reconfirmar, alergias y clientes VIP.",
            "Accesos rápidos: **Nueva reserva** (por teléfono), **Walk-in** y **Abrir sala**.",
          ],
        },
        {
          id: "reservas",
          h: "Reservas: Hoy, Recién entradas y Próximas",
          blocks: [
            {
              list: [
                "**Recién entradas**: las reservas creadas en las últimas 48 h, sean para el día que sean.",
                "**Hoy**: las del día. Con el selector de fecha y **Filtrar** ves otro día.",
                "**Próximas**: todas las reservas futuras agrupadas por día.",
              ],
            },
            "Toca una reserva para ver su detalle: comensales, servicio, origen, mesa, código, notas, alergias, quién la atiende (**Atendido por**) y los emails que ha recibido el cliente.",
          ],
        },
        {
          id: "host",
          h: "Vista Host",
          blocks: [
            "En **Host** tienes el servicio de hoy pensado para la tableta de la entrada: arriba la ocupación por servicio (toca uno para filtrar) y dos pestañas, **Timeline** (lista por hora) y **Mapa** (el plano en vivo).",
            "Cada reserva muestra hora, nombre, personas, mesa, avisos (alergias, VIP…) y los botones para cambiar el estado.",
          ],
        },
        {
          id: "estados",
          h: "Estados de una reserva",
          blocks: [
            {
              list: [
                "**Grupo solicitado**: grupo pendiente de que lo apruebes.",
                "**Pendiente**: reserva online pendiente de validar.",
                "**Confirmada**.",
                "**Llega tarde**: se marca a mano, o sola cuando pasan 15 minutos de la hora («sin marcar: pasada la hora»).",
                "**Ha llegado**: está en el local, esperando mesa.",
                "**Sentados**.",
                "**Mesa liberada**: se han ido y la mesa vuelve a estar libre.",
                "**Cancelada** y **No show** (no se presentó).",
              ],
            },
            "Cambia el estado con los botones de la reserva: **Confirmar**, **Ha llegado**, **Sentar**, **Liberar mesa**, **No show**, **Cancelar**…",
            { note: "Al marcar **No show** se suma al historial del cliente y, si tenía tarjeta en garantía, se cobra la penalización. Si te equivocas, puedes pasarla a **Ha llegado** o **Sentar**." },
          ],
        },
      ],
      tips: [
        "Libera la mesa en cuanto se vayan: el mapa y la disponibilidad online se actualizan al momento.",
        "Activa las notificaciones push para enterarte de cada reserva nueva sin mirar el panel.",
      ],
      related: ["floor-plan", "guests", "account"],
      keywords: ["hoy", "servicio", "timeline", "host", "estado", "confirmar", "llegada", "sentar", "no show", "cancelar", "pendiente", "grupo"],
    },
    {
      id: "floor-plan",
      slug: "mapa-de-sala",
      category: "service",
      title: "Mapa de sala: editor y modo en vivo",
      description: "Dibuja zonas y mesas, crea combinaciones para grupos y, en servicio, sienta walk-ins y cambia de mesa.",
      roles: ["owner", "manager", "host"],
      rolesNote: "El modo **En vivo** lo usa todo el equipo; el **Editor**, solo propietarios y encargados.",
      purpose: "Ver el estado de cada mesa en tiempo real y que las reservas se asignen a mesas que de verdad existen.",
      sections: [
        {
          id: "editor",
          h: "Dibujar el plano (Editor)",
          blocks: [
            {
              steps: [
                "Ve a [Mapa de sala](/dashboard/floor-plan) y pulsa **Editor**.",
                "Si no hay salas, pulsa **Crear primera zona**. Con **+ Zona** añades más (Terraza, Barra…).",
                "Añade mesas con los botones de **Mesa**: Cuadrada, Redonda, Rectangular o Barra / taburete. Arrástralas a su sitio.",
                "Toca una mesa para cambiar su **Nombre**, **Forma**, **Mín. pax**, **Máx. pax** y si es **Reservable online**.",
                "Añade paredes, barra, puertas, columnas, plantas o rótulos con los botones de **Sala**. Son decorativos.",
                "Pulsa **Guardar**. El plano aparece al momento en **En vivo** y en la vista Host.",
              ],
            },
            "Atajos: Ctrl+Z deshace, Ctrl+D duplica, Supr borra y las flechas mueven. Con **Varias** (o Mayús + clic) seleccionas varias mesas a la vez.",
          ],
        },
        {
          id: "combinaciones",
          h: "Combinaciones para grupos",
          blocks: [
            {
              steps: [
                "En el editor, selecciona las mesas que juntáis para grupos (**Varias** o Mayús + clic).",
                "Pulsa **Unir N mesas**.",
                "En **Combinaciones para grupos**, ajusta el nombre, **Mín. pax** y **Máx. pax**. Para deshacerla, **Separar mesas**.",
                "Pulsa **Guardar**.",
              ],
            },
            "Así el sistema puede ofrecer y asignar la combinación a un grupo que no cabe en una sola mesa.",
          ],
        },
        {
          id: "en-vivo",
          h: "Modo En vivo",
          blocks: [
            "Arriba eliges el turno (o **Todo el día**) y ves cuántas mesas están **Libres**, **Reservadas**, **Ocupadas** y **Bloqueadas**, y cuántos comensales hay **En sala**. Se actualiza solo cada 10 segundos.",
            "Toca una mesa para ver quién está, la siguiente reserva y las acciones. Desde ahí también puedes **Bloquear mesa** para que no se asigne ni se ofrezca.",
            "La lista lateral tiene tres pestañas: **Sin mesa**, **Próximas** y **En sala**.",
          ],
        },
        {
          id: "walk-in",
          h: "Sentar un walk-in",
          blocks: [
            {
              steps: [
                "Pulsa **Walk-in** (o toca una mesa libre → **Sentar walk-in**).",
                "Indica las **Personas** y toca la mesa o mesas en el plano (o elige una de las sugeridas).",
                "Si quieres, añade nombre, teléfono y una nota.",
                "Pulsa **Sentar N en …**. Entran directamente como sentados.",
              ],
            },
          ],
        },
        {
          id: "reasignar",
          h: "Asignar o cambiar de mesa",
          blocks: [
            {
              steps: [
                "Toca la reserva (en la mesa o en la lista) y pulsa **Asignar mesa** o **Cambiar de mesa**.",
                "Elige una de las sugerencias (la mejor va marcada con ✦; puede ser una combinación) y pulsa **Asignar**, o toca las mesas en el plano.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Pon nombres cortos y fáciles de decir en voz alta: «T4», «Barra 2».",
        "Marca como no reservables online las mesas que quieras reservar para walk-in.",
      ],
      related: ["availability", "reservations"],
      keywords: ["plano", "mesas", "sala", "zonas", "terraza", "combinar", "juntar mesas", "walk-in", "sin reserva", "cambiar mesa", "bloquear mesa"],
    },
    {
      id: "guests",
      slug: "clientes",
      category: "customers",
      title: "Clientes (CRM): ficha, alergias, etiquetas y RGPD",
      description: "La ficha 360º de cada cliente, alergias, etiquetas automáticas, duplicados, importar/exportar y derechos RGPD.",
      roles: ["owner", "manager", "host"],
      rolesNote: "Sala (host) consulta fichas y añade notas. Editar, etiquetar, fusionar, importar, exportar y anonimizar es de propietarios y encargados.",
      purpose: "Conocer a cada cliente (visitas, gustos, alergias) y cuidar su privacidad como manda el RGPD.",
      sections: [
        {
          id: "lista",
          h: "La lista de clientes",
          blocks: [
            "Los clientes se crean solos con cada reserva. En [Clientes](/dashboard/guests) busca por nombre, teléfono, email o empresa y filtra por consentimiento, alergias, etiquetas, visitas, no-shows o última visita.",
            "También puedes **Añadir cliente**, **Importar clientes (CSV)** (con vista previa y detección de duplicados) o **Descargar CSV** con los filtros actuales.",
          ],
        },
        {
          id: "ficha",
          h: "La ficha 360º",
          blocks: [
            "Al abrir un cliente ves sus indicadores (**Visitas**, **No-shows**, **Cancelaciones**, **Comensales medios**, **Canal preferido**, gasto si tienes TPV, primera, última y próxima visita), la **Actividad**, las **Preferencias** y las **Notas internas**.",
            "Los avisos para sala (alergias, VIP, no-shows…) salen también en la reserva, en la vista Host y en el mapa.",
          ],
        },
        {
          id: "alergias",
          h: "Alergias y preferencias",
          blocks: [
            {
              steps: [
                "En la ficha, en **Preferencias**, pulsa **Editar preferencias**.",
                "Marca las **Alergias (14 alérgenos UE)**, **Intolerancias**, **Dieta**, **Accesibilidad** y **Ocasiones habituales**.",
                "En **Mesa y sala** anota zona y mesa preferidas u otras indicaciones.",
                "Pulsa **Guardar preferencias**.",
              ],
            },
          ],
        },
        {
          id: "etiquetas",
          h: "Etiquetas automáticas",
          blocks: [
            "En **Etiquetas automáticas** el sistema marca solo a los clientes según su historial: **VIP**, **Habitual**, **En riesgo**, **Nuevo** y **No-show reincidente**. Cada cliente muestra por qué la tiene (✦).",
            "Un encargado puede activar o desactivar cada regla y cambiar sus umbrales (p. ej. VIP a partir de 10 visitas) y pulsar **Guardar**.",
          ],
        },
        {
          id: "duplicados",
          h: "Duplicados",
          blocks: [
            {
              steps: [
                "Abre **Clientes › Duplicados**: verás las parejas que parecen la misma persona.",
                "Pulsa **Comparar y fusionar**, elige qué ficha se conserva y qué dato quedarte en cada campo.",
                "Pulsa **Fusionar en …**. Se unen reservas, preferencias, alergias, notas y gasto; el consentimiento que queda es el más reciente del cliente.",
              ],
            },
          ],
        },
        {
          id: "rgpd",
          h: "RGPD: exportar y anonimizar",
          blocks: [
            "En la ficha, en **Protección de datos**:",
            {
              list: [
                "**Exportar datos (JSON)**: descarga todo lo que guardas del cliente, para atender una solicitud de acceso.",
                "**Anonimizar**: borra de forma irreversible sus datos personales (derecho al olvido). En la ventana, escribe ANONIMIZAR para confirmar y pulsa **Anonimizar definitivamente**. Las reservas se conservan para tus estadísticas, sin datos personales.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Pide al equipo que anote las alergias en la ficha, no solo en la reserva: así aparecen en las próximas visitas.",
        "Revisa los duplicados una vez al mes.",
      ],
      related: ["communications", "reservations"],
      keywords: ["crm", "comensales", "ficha", "alergia", "alérgenos", "intolerancia", "vip", "etiquetas", "fusionar", "importar", "csv", "rgpd", "gdpr", "olvido", "anonimizar"],
    },
    {
      id: "communications",
      slug: "comunicaciones-campanas",
      category: "customers",
      title: "Comunicaciones y campañas",
      description: "Emails de confirmación, recordatorios y reconfirmación; validación manual; campañas con consentimiento y baja.",
      roles: ["owner", "manager"],
      purpose: "Que cada cliente reciba el email adecuado con tu tono, que confirme su asistencia y que puedas invitarle a volver.",
      sections: [
        {
          id: "plantillas",
          h: "Plantillas de email",
          blocks: [
            {
              steps: [
                "Ve a [Ajustes › Comunicaciones](/dashboard/settings/communications).",
                "Elige un correo de la lista: **Reserva confirmada**, **Reserva recibida**, **Solicitud de grupo**, **Reserva validada**, **Reserva modificada**, **Reserva cancelada**, **Recordatorio de reconfirmación**, **Reserva reconfirmada** o **No presentado**.",
                "Actívalo o desactívalo con su interruptor. Pulsa **Editar** para cambiar **Asunto** y **Texto**.",
                "Usa variables como `{{nombre}}`, `{{fecha}}`, `{{hora}}`, `{{personas}}` o `{{enlace_gestionar}}` (las tienes en **Variables disponibles**). Puedes añadir una imagen de hasta 2 MB.",
                "Pulsa **Guardar correo**. **Restaurar texto por defecto** vuelve al original.",
              ],
            },
            "Los recordatorios automáticos 24 h y 2 h antes de la reserva se envían solos, con un texto fijo.",
          ],
        },
        {
          id: "validacion",
          h: "Validación manual y grupos",
          blocks: [
            {
              list: [
                "**Validar a mano las reservas online**: entran como **Pendiente** y el cliente recibe «Reserva recibida». Al confirmarlas, recibe «Reserva validada».",
                "**Solicitud de grupo a partir de (personas)**: los grupos de ese tamaño o mayores entran como **Grupo solicitado** hasta que los apruebes. Vacío = desactivado.",
              ],
            },
          ],
        },
        {
          id: "reconfirmacion",
          h: "Reconfirmación",
          blocks: [
            "Marca **Enviar recordatorio de reconfirmación a las reservas confirmadas** e indica **Pedir reconfirmación (días antes)**. El cliente confirma con un clic desde el email; en el panel verás «Reconfirmada» y en el **Resumen** una alerta con las que siguen sin reconfirmar.",
            "Pulsa **Guardar ajustes**.",
          ],
        },
        {
          id: "campanas",
          h: "Campañas",
          blocks: [
            {
              steps: [
                "Ve a [Campañas](/dashboard/campaigns).",
                "Pon un **Nombre**, elige el **Segmento** (o **Todos los comensales**) y, si quieres, un **Código promo**.",
                "Marca los canales: **Email**, **SMS** o **WhatsApp**.",
                "Escribe el **Asunto (email)** y el **Mensaje**. Puedes usar `{{firstName}}`, `{{venueName}}` y `{{promoCode}}`.",
                "Elige **Programar** (fecha y hora) o **Enviar ahora**, y pulsa **Crear campaña**. Sin ninguna de las dos se guarda como borrador.",
              ],
            },
            { note: "Solo se envía a clientes que aceptaron comunicaciones por ese canal (la casilla del widget o su ficha). Cada mensaje lleva un enlace para darse de baja, y quien se da de baja deja de recibirlas al momento. Para enviar o programar debes haber confirmado tu email." },
          ],
        },
      ],
      tips: [
        "Escribe como hablas en sala: corto, cercano y con tu nombre.",
        "Para campañas, empieza por un segmento pequeño (p. ej. clientes «En riesgo») con una invitación concreta.",
      ],
      related: ["guests", "policies"],
      keywords: ["email", "correo", "plantilla", "recordatorio", "reconfirmar", "validar", "pendiente", "grupo", "campaña", "newsletter", "sms", "whatsapp", "consentimiento", "baja", "promo"],
    },
    {
      id: "team",
      slug: "equipo-roles",
      category: "business",
      title: "Equipo, roles e invitaciones",
      description: "Invita a encargados y personal de sala, elige el rol de cada uno y retira accesos.",
      roles: ["owner"],
      rolesNote: "Solo el propietario invita y cambia roles. El resto del equipo ve la lista.",
      purpose: "Que cada persona entre con su propio acceso y vea solo lo que necesita.",
      sections: [
        {
          id: "roles",
          h: "Qué puede hacer cada rol",
          blocks: [
            {
              list: [
                "**Propietario**: control total, incluido el equipo y los ajustes.",
                "**Encargado**: gestiona reservas, clientes y ajustes del local; ve analítica, campañas y promos.",
                "**Sala (host)**: opera la sala y las reservas; ve los ajustes sin editarlos y no ve analítica ni marketing.",
              ],
            },
          ],
        },
        {
          id: "invitar",
          h: "Invitar a alguien",
          blocks: [
            {
              steps: [
                "Ve a [Ajustes › Equipo](/dashboard/settings/team).",
                "En **Invitar al equipo** escribe su **Email** y elige el **Rol**.",
                "Pulsa **Invitar**. Recibirá un enlace para crear su acceso (con contraseña o Google) o vincular su cuenta. El enlace caduca en 7 días.",
              ],
            },
            "En **Invitaciones pendientes** puedes **Reenviar** o **Anular** cada invitación.",
            { note: "Para invitar debes haber confirmado tu email." },
          ],
        },
        {
          id: "cambiar",
          h: "Cambiar el rol o quitar el acceso",
          blocks: [
            "En la lista del equipo, cambia el rol con su selector o pulsa **Quitar acceso**. El local siempre necesita al menos un propietario. Si eres tú, verás **Salir del local**.",
          ],
        },
      ],
      tips: ["Crea un acceso por persona, no uno compartido: así sabes quién atiende cada reserva."],
      related: ["account", "getting-started"],
      keywords: ["usuarios", "empleados", "camareros", "permisos", "rol", "invitación", "propietario", "encargado", "host", "acceso"],
    },
    {
      id: "analytics",
      slug: "analitica",
      category: "business",
      title: "Analítica y exportar CSV",
      description: "Reservas, cubiertos, ocupación, canales, no-shows y antelación comparados con el periodo anterior.",
      roles: ["owner", "manager"],
      purpose: "Entender cómo va tu restaurante y decidir con datos: qué días llenas, de dónde vienen las reservas y dónde fallan.",
      sections: [
        {
          id: "periodo",
          h: "Elegir el periodo",
          blocks: [
            "En [Analítica](/dashboard/analytics) elige **Últimos 7 días**, **Últimos 30 días**, **Últimos 90 días** o **Este mes**, o pon **Desde** y **Hasta** y pulsa **Aplicar**. Todo se compara con el periodo anterior de la misma duración.",
          ],
        },
        {
          id: "indicadores",
          h: "Qué verás",
          blocks: [
            {
              list: [
                "Indicadores: **Reservas**, **Cubiertos**, **Ocupación**, **Tasa de no-show**, **Tasa de cancelación**, **Antelación media**, **Tamaño medio de grupo**, **Clientes nuevos** y **Depósitos cobrados**.",
                "**Cubiertos por día** frente al periodo anterior.",
                "**Ocupación por franja**: media de comensales por hora y día de la semana.",
                "**Canales**, **Nuevos vs recurrentes**, **No-shows por día de la semana** y **Antelación de reserva**.",
              ],
            },
          ],
        },
        {
          id: "csv",
          h: "Exportar a CSV",
          blocks: [
            "Pulsa **Exportar CSV** para descargar los datos del periodo elegido y abrirlos en Excel o Google Sheets. Para exportar clientes, usa **Descargar CSV** en **Clientes**.",
          ],
        },
      ],
      tips: ["Mira los no-shows por día de la semana: si un día destaca, pide reconfirmación o garantía solo ese día."],
      related: ["policies", "guests"],
      keywords: ["estadísticas", "informes", "datos", "ocupación", "excel", "csv", "exportar", "canales", "no-show", "kpi"],
    },
    {
      id: "support",
      slug: "preguntas-y-contacto",
      category: "support",
      title: "Preguntas frecuentes y contacto",
      description: "Respuestas rápidas a las dudas más habituales y cómo contactar con el equipo de Taula Plena.",
      roles: ["owner", "manager", "host"],
      purpose: "Resolver las dudas del día a día y saber a quién acudir cuando algo no funciona.",
      sections: [
        {
          id: "no-email",
          h: "No me llega el email de confirmación",
          blocks: [
            "Mira en spam y promociones. Después pulsa **Reenviar email** en el aviso del panel. El enlace dura 24 horas: si ha caducado, pide uno nuevo. Más en [Primeros pasos](guide:getting-started#email).",
          ],
        },
        {
          id: "no-horas",
          h: "El widget no ofrece horas",
          blocks: [
            {
              list: [
                "Comprueba que el servicio está activo y tiene días y horas en [Horarios y turnos](guide:schedules#turnos).",
                "Revisa si hay un cierre, festivo o bloqueo ese día en el calendario de excepciones.",
                "Mira la antelación mínima y máxima y el control de entradas en [Reglas de disponibilidad](guide:availability#online).",
                "Si trabajas por mesas, comprueba que hay mesas reservables online que admitan ese número de personas.",
              ],
            },
          ],
        },
        {
          id: "cliente-cancelar",
          h: "¿Cómo cancela o cambia un cliente su reserva?",
          blocks: [
            "Con el enlace de los emails que recibe («gestionar» o «cancelar»). Si cancela, te llega «Cancelación del cliente» si tienes activadas las notificaciones push. Tú puedes cancelar desde el detalle de la reserva.",
          ],
        },
        {
          id: "no-editar",
          h: "No puedo editar los ajustes",
          blocks: [
            "Tu rol es Sala (host), que solo consulta los ajustes. Pide a un encargado o al propietario que cambie tu rol en [Equipo](guide:team#cambiar).",
          ],
        },
        {
          id: "comisiones",
          h: "¿Cobráis comisión por reserva?",
          blocks: ["No. Ni por las reservas del widget ni por las que introduces tú."],
        },
        {
          id: "datos",
          h: "¿De quién son los datos de los clientes?",
          blocks: [
            "Tuyos. El restaurante es el responsable del tratamiento y Taula Plena el encargado. Puedes exportarlos cuando quieras; ver [Clientes](guide:guests#rgpd).",
          ],
        },
        {
          id: "contacto",
          h: "Contacta",
          blocks: [
            "Escríbenos con el formulario de abajo o a [hola@taulaplena.com](mailto:hola@taulaplena.com). Cuéntanos el nombre de tu restaurante y, si puedes, la pantalla donde estabas y qué ha pasado. Respondemos en menos de un día laborable.",
          ],
        },
      ],
      tips: ["Si algo falla, una captura de pantalla nos ayuda a resolverlo antes."],
      related: ["getting-started", "availability", "widget"],
      keywords: ["ayuda", "soporte", "contacto", "problema", "error", "duda", "faq", "email", "comisión"],
    },
  ],
};
