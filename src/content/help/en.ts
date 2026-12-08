import type { HelpLanguagePack } from "./types";

/**
 * Help centre in English. The dashboard is in Spanish for now: button and
 * screen names are quoted as they appear, with a translation where useful.
 */
export const en: HelpLanguagePack = {
  chrome: {
    basePath: "help",
    metaTitle: "Help centre",
    metaDescription:
      "Step-by-step guides to Taula Plena: sign-up, opening hours, widget, today's bookings, floor plan, guests, campaigns and team.",
    kicker: "Help centre",
    title: "How can we help?",
    lead: "Short, practical guides to get your restaurant set up and to run every service with Taula Plena.",
    searchLabel: "Search the help centre",
    searchPlaceholder: "E.g. holiday, QR, deposit, allergies…",
    searchEmpty: "No guides found. Try another word or get in touch.",
    searchClear: "Clear search",
    searchResults: (n) => (n === 1 ? "1 guide" : `${n} guides`),
    panelNote:
      "The dashboard is in Spanish for now: button and screen names are shown in **bold** exactly as they appear, often with a translation in brackets.",
    categories: [
      { id: "start", title: "Getting started", description: "Sign-up, setup wizard and your account." },
      { id: "setup", title: "Set up your restaurant", description: "Hours, rules, policies and widget." },
      { id: "service", title: "Running the service", description: "Today's bookings, Host view and floor plan." },
      { id: "customers", title: "Guests and messaging", description: "CRM, emails and campaigns." },
      { id: "business", title: "Team and business", description: "Roles, invitations and analytics." },
      { id: "support", title: "Support", description: "FAQ and contact." },
    ],
    breadcrumbHome: "Help",
    whoCan: "Who can do this",
    roleNames: { owner: "Owner", manager: "Manager", host: "Floor staff (host)" },
    purpose: "What it's for",
    tips: "Tips",
    related: "Related guides",
    onThisPage: "In this guide",
    openPanel: "Open in the dashboard",
    stillStuck: "Still stuck?",
    stillStuckBody: "Write to us and we'll reply within one working day.",
    contactCta: "Contact us",
    writeUs: "Or email",
    backToHelp: "Back to help",
    readTime: (min) => `${min} min read`,
  },
  guides: [
    {
      id: "getting-started",
      slug: "getting-started",
      category: "start",
      title: "Getting started: sign-up, email and setup wizard",
      description: "Create your account, confirm your email, complete the 6-step wizard and the «Primeros pasos» checklist.",
      roles: ["owner"],
      rolesNote: "Managers also see the «Primeros pasos» checklist.",
      purpose:
        "Get your restaurant taking bookings in minutes: profile, services, floor, rules and widget, plus everything you need to put it on your website.",
      sections: [
        {
          id: "alta",
          h: "1. Create your account",
          blocks: [
            {
              steps: [
                "On the Taula Plena website, click **Try it free**.",
                "Choose **Sign up with Google** or fill in **Your name**, **Restaurant name**, **Email** and **Password** (at least 8 characters).",
                "Tick «I accept the terms of service and the data processing agreement». It's required, also for Google sign-up.",
                "Click **Create account**. You'll go straight into the setup wizard.",
              ],
            },
            "No card is needed to get started.",
          ],
        },
        {
          id: "email",
          h: "2. Confirm your email",
          blocks: [
            {
              steps: [
                "Open the email we sent you and click the link. You'll see «Email confirmado» (email confirmed).",
                "Not there? Check your spam folder. In the dashboard, click **Reenviar email** (resend) in the yellow **Confirma tu email** notice.",
              ],
            },
            { note: "The link expires after 24 hours. Until you confirm, you can't invite your team or launch campaigns." },
            "If you signed up with Google, your email is already confirmed.",
          ],
        },
        {
          id: "asistente",
          h: "3. The 6-step setup wizard",
          blocks: [
            {
              steps: [
                "**Tu local** (your venue): search for your restaurant on Google to import address, phone, photos and hours. If it isn't listed, click «Dalo de alta a mano» (add it manually) and fill in **Datos básicos**.",
                "**Datos y turnos** (details and services): check your profile (address, phone, website, description), cuisine and venue type, average price, photos (the first one is the cover) and the suggested lunch and dinner services.",
                "**Sala** (floor): choose **Tengo mesas** (I have tables, recommended) or **Solo aforo** (capacity only). With tables, say how many you have and how many seats each, or start from a template, then click **Crear mi sala**.",
                "**Reglas** (rules): booking length, minimum notice, how far ahead guests can book, maximum online party size and whether to **Revisar cada reserva antes de confirmarla** (review each booking first).",
                "**Widget**: pick your main colour and upload your logo. Click **Guardar y terminar**.",
                "**¡Listo!** (done): copy your booking link and website code, download the QR code and follow the steps for Google's «Reservar» (Reserve) button. Click **Ir a mi panel**.",
              ],
            },
            "You can leave at any time with **Terminar más tarde** (finish later). On the **Resumen** (overview) screen you'll see «Termina de configurar tu restaurante» with a **Continuar** button to pick up where you left off.",
          ],
        },
        {
          id: "checklist",
          h: "4. The «Primeros pasos» checklist",
          blocks: [
            "The dashboard **Resumen** shows the **Primeros pasos** (first steps) checklist with six tasks:",
            {
              list: [
                "**Completa el perfil**: description, photo, cuisine, address and price.",
                "**Configura el plano de sala**: lay out your tables.",
                "**Invita a tu equipo**: invite your team.",
                "**Haz una reserva de prueba**: make a test booking from your own widget.",
                "**Conecta tu web**: put the booking button on your website and Google.",
                "**Activa las comunicaciones**: review your guest emails.",
              ],
            },
            "Most tick themselves. «Conecta tu web» and «Activa las comunicaciones» are ticked with **Ya está hecho** (done).",
            "To see the dashboard with some activity, click **Rellenar con reservas de prueba** (fill with test bookings). Their emails are fake (@demo.invalid) and nothing is ever sent to them. Remove them with **Borrar datos de ejemplo**.",
            "You can hide the checklist with the ✕. To bring it back: **Mi cuenta** → **Volver a mostrar Primeros pasos**.",
          ],
        },
      ],
      tips: [
        "Make your test booking on your phone, like a guest would: you'll see the emails they receive.",
        "Everything in the wizard can be changed later in **Ajustes** (settings).",
      ],
      related: ["schedules", "widget", "team"],
      keywords: ["sign up", "register", "create account", "onboarding", "verify", "confirm email", "checklist", "sample data"],
    },
    {
      id: "account",
      slug: "account",
      category: "start",
      title: "Your account: password, Google and notifications",
      description: "Change your password, link Google and turn on push alerts on your phone by installing the dashboard as an app.",
      roles: ["owner", "manager", "host"],
      purpose: "Manage how you log in and get a phone alert when a booking comes in or changes.",
      sections: [
        {
          id: "contrasena",
          h: "Change or create your password",
          blocks: [
            {
              steps: [
                "Open the user menu (your initial, top right) → **Mi cuenta** (my account).",
                "Under **Cambiar contraseña**, enter your **Contraseña actual** (current), the **Nueva contraseña** (new) and repeat it.",
                "Click **Cambiar contraseña**. Your sessions on other devices will be signed out.",
              ],
            },
            "If you only log in with Google, you'll see **Crear contraseña** (create password) so you can also log in with your email.",
            "Forgotten it? On the login screen, click **¿Has olvidado tu contraseña?** and we'll email you a link.",
          ],
        },
        {
          id: "google",
          h: "Log in with Google",
          blocks: [
            {
              steps: [
                "In **Mi cuenta** → **Inicio de sesión con Google**, click **Vincular cuenta de Google** (link Google account).",
                "Choose your Google account. From now on you'll log in with one click.",
              ],
            },
            "To **Desvincular** (unlink) Google you need to set a password first.",
          ],
        },
        {
          id: "push",
          h: "Push notifications on your phone",
          blocks: [
            {
              steps: [
                "Open the dashboard in your phone's browser.",
                "Install it as an app. On iPhone/iPad: **Share** → **Add to Home Screen**, then open it from the icon (on iPhone, notifications only work this way). On Android, the browser offers «Install app» or «Add to Home screen».",
                "Tap the bell button in the header → **Activar en este dispositivo** (turn on for this device) and allow the permission.",
                "Under **Avisarme de** (notify me about), choose **Nuevas reservas** (new bookings), **Cancelaciones del cliente** (guest cancellations), **Solicitudes pendientes de validar** (requests to approve) and **Modificaciones** (changes).",
                "Check it works with **Enviar prueba** (send test).",
              ],
            },
            { note: "If it says «Bloqueadas» (blocked), allow notifications for this site in your browser or phone settings." },
          ],
        },
      ],
      tips: ["Turn notifications on for every device you use (phone, front-of-house tablet…): they're saved per device."],
      related: ["team", "reservations"],
      keywords: ["password", "forgot password", "login", "access", "push", "alerts", "app", "pwa", "iphone", "android", "install"],
    },
    {
      id: "schedules",
      slug: "opening-hours-services-exceptions",
      category: "setup",
      title: "Opening hours, services and exceptions",
      description: "Set your services (lunch, dinner…) and mark closures, holidays, special hours, events and blocked time slots.",
      roles: ["owner", "manager"],
      rolesNote: "Floor staff (host) can view hours but not change them.",
      purpose: "Decide which days and times can be booked. The standard week repeats; exceptions change a single day.",
      sections: [
        {
          id: "turnos",
          h: "Create and edit services",
          blocks: [
            {
              steps: [
                "Go to [Ajustes › Horarios y turnos](/dashboard/settings/schedules) (settings › hours and services).",
                "In **Semana tipo** (standard week), next to «Añadir servicio:», click **Comida** (lunch), **Cena** (dinner), **Brunch** or **Personalizado** (custom).",
                "In the service card, set **Nombre** (name), **Duración por defecto (min)** (default length), **Intervalo entre horas** (time-slot interval) and the colour.",
                "In **Franjas por día** (hours per day), tick the open days and set **Desde** (from), **Hasta** (to) and, optionally, **Última reserva** (last booking; empty = automatic). **Copiar a todos** copies one day's hours to the whole week.",
                "Click **Guardar servicio** (save service).",
              ],
            },
            "The **Servicio activo** switch stops offering a service without losing its settings. The arrows change the order.",
          ],
        },
        {
          id: "excepciones",
          h: "Closures, holidays and special days",
          blocks: [
            {
              steps: [
                "In the **Calendario de excepciones** (exceptions calendar), tap the day.",
                "Click **+ Excepción** and choose the **Tipo** (type): **Cierre** (closed), **Festivo** (holiday), **Horario especial** (special hours) or **Evento** (event).",
                "In **Afecta a** (applies to), keep **Todos los servicios** (all services) or pick one (e.g. close dinner only).",
                "Enter the **Motivo** (reason; your team sees it). For special hours and events, set **Desde**, **Hasta** and **Últ. reserva**.",
                "For an **Evento** you can turn on **Cerrar reservas online** (close online bookings): only your team can book that day.",
                "Click **Guardar** (save).",
              ],
            },
            { note: "Exceptions override the standard week for that day only. Existing bookings aren't cancelled automatically: check them in **Reservas**." },
          ],
        },
        {
          id: "bloqueos",
          h: "Block a time slot",
          blocks: [
            "To stop bookings for a specific period (e.g. 21:00 to 22:00 for a large group):",
            {
              steps: [
                "Tap the day in the calendar and click **+ Bloquear franja** (block slot).",
                "Set **Desde**, **Hasta**, the **Servicio** (or **Todos**) and the **Motivo**.",
                "Click **Bloquear**. To remove it, use the bin icon next to the block.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Add the year's public holidays in one go at the start of the season.",
        "If a service starts at 20:00 but the kitchen closes at 23:00, set **Última reserva** to 22:30.",
      ],
      related: ["availability", "reservations"],
      keywords: ["hours", "opening times", "services", "lunch", "dinner", "closed", "holidays", "christmas", "bank holiday", "private event", "block"],
    },
    {
      id: "availability",
      slug: "availability-rules",
      category: "setup",
      title: "Availability rules and waiting list",
      description: "Capacity, length by party size, booking notice, online maximum, pacing, walk-in tables and the waiting list.",
      roles: ["owner", "manager"],
      rolesNote: "Floor staff (host) can view the rules but not change them.",
      purpose: "Never take more bookings than you can serve, keep the kitchen from being swamped and save room for walk-ins.",
      sections: [
        {
          id: "aforo",
          h: "Venue capacity",
          blocks: [
            {
              steps: [
                "Go to [Ajustes › Disponibilidad y reglas](/dashboard/settings/availability) (settings › availability and rules).",
                "In **Cómo se controla el aforo** (how capacity is controlled), choose **Por mesas** (by tables, assigns tables automatically using your floor plan) or **Por cubiertos (simple)** (by covers).",
                "Check **Aforo total (cubiertos)** (total covers), **Máx. comensales por reserva** (max party size), **Intervalo entre horas del local** (slot interval) and **Margen entre reservas (min)**, the time to clear and reset a table.",
              ],
            },
          ],
        },
        {
          id: "duracion",
          h: "Booking length by party size",
          blocks: [
            "Large groups stay longer. In **Duración según tamaño del grupo**, click **Añadir tramo** (add band) and set **De** (from), **A** (to; empty = «or more») guests and the **Minutos**. Example: 1–2 → 90 min; 7 or more → 150 min.",
            "If a party size doesn't match any band, the service's default length is used.",
          ],
        },
        {
          id: "online",
          h: "Online booking rules",
          blocks: [
            {
              list: [
                "**Antelación mínima** (minimum notice): avoids last-minute bookings (e.g. «2 horas»).",
                "**Antelación máxima (días)** (maximum days ahead): how far ahead guests can book.",
                "**Máx. comensales online** (online party limit): larger groups see your phone number instead.",
              ],
            },
            "These rules only apply to the widget, the marketplace and channels. Your team can override them from the dashboard.",
          ],
        },
        {
          id: "entradas",
          h: "Pacing per service",
          blocks: [
            "In **Aforo por turno y control de entradas** (capacity per service and pacing) you can cap, per service, the **Aforo del turno (cubiertos)** (covers per service), **Cubiertos por franja** (covers per slot) and **Reservas por franja** (bookings per slot). Empty = no limit.",
            "Example: with 12 covers per slot, no more than 12 guests will arrive at 21:00 even if tables are free. Only online bookings are affected.",
          ],
        },
        {
          id: "walk-in",
          h: "Tables kept for walk-ins and phone",
          blocks: [
            "In **Reservado para walk-in y teléfono** (kept for walk-ins and phone):",
            {
              list: [
                "With **Por mesas**: untick the tables you don't want to offer online. They become «solo walk-in».",
                "With **Por cubiertos**: enter the **Cubiertos que no se ofrecen online** (covers not offered online).",
              ],
            },
            "You can also set this table by table in the floor plan editor with **Reservable online**.",
          ],
        },
        {
          id: "lista-espera",
          h: "Waiting list",
          blocks: [
            "Turn on **Lista de espera** (waiting list). When there's no availability, the widget offers «Join the waiting list» with a preferred time.",
            "The guest's details are saved in **Clientes** (guests). For now the list has no screen of its own in the dashboard, and your team lets guests know when a table frees up.",
          ],
        },
        {
          id: "guardar",
          h: "Save",
          blocks: ["Click **Guardar cambios** (save changes) in the bottom bar. **Descartar** undoes unsaved changes."],
        },
      ],
      tips: [
        "Start with moderate pacing and fine-tune it after a couple of services using **Analítica**.",
        "Keep at least one or two tables for walk-ins if you get a lot of passing trade.",
      ],
      related: ["schedules", "floor-plan", "policies"],
      keywords: ["capacity", "covers", "overbooking", "notice", "lead time", "party size", "duration", "pacing", "slot", "walk-in", "waitlist", "waiting list"],
    },
    {
      id: "policies",
      slug: "policies-deposits",
      category: "setup",
      title: "Policies, deposits and card guarantee",
      description: "Free cancellation, a per-person deposit or a card guarantee with Stripe, and the terms guests accept.",
      roles: ["owner", "manager"],
      purpose: "Cut no-shows and make your terms clear before guests confirm their booking.",
      sections: [
        {
          id: "cancelacion",
          h: "Cancellation",
          blocks: [
            "In [Ajustes › Políticas y depósitos](/dashboard/settings/policies) (settings › policies and deposits), set **Cancelación gratuita hasta (horas antes)** (free cancellation up to X hours before). 0 = guests can cancel at any time. It's shown in the widget and emails.",
          ],
        },
        {
          id: "garantia",
          h: "Booking guarantee",
          blocks: [
            {
              steps: [
                "In **Garantía de la reserva**, choose **Sin garantía** (none), **Tarjeta en garantía** (card guarantee) or **Depósito por persona** (per-person deposit).",
                "Deposit: set the **Depósito por persona (€)**. It's charged when booking and taken off the bill.",
                "Card: set the **Penalización por no-show, por persona (€)** (no-show fee per person). The card is stored with Stripe and is only charged if you mark the booking as **No show**.",
                "Under **¿Cuándo se pide?** (when is it required?) choose **Todas las reservas** (all bookings), **Solo grupos** (groups from X guests) or **Solo fechas concretas** (specific dates, e.g. New Year's Eve).",
                "Check the **Lo que verá el cliente** (what the guest will see) sentence and click **Guardar cambios**.",
              ],
            },
            { note: "Payments go through Stripe via Taula Plena. If you see «Stripe no está configurado en este servidor» (Stripe isn't set up), contact us before turning on a guarantee: without Stripe, guests who are asked for one can't complete their booking online." },
          ],
        },
        {
          id: "condiciones",
          h: "Booking terms",
          blocks: [
            "In **Condiciones de la reserva** (booking terms), write the text guests must read and accept in the widget (max. 2,000 characters). Leave it empty if you don't need acceptance.",
          ],
        },
        {
          id: "validacion",
          h: "Approving bookings manually and group requests",
          blocks: [
            "If you'd rather approve every booking, or just large groups, set it up in [Ajustes › Comunicaciones](/dashboard/settings/communications): see [Messaging and campaigns](guide:communications#validacion).",
          ],
        },
      ],
      tips: [
        "Only ask for a guarantee where it matters: groups and key dates. Day to day, reminders and reconfirmation are usually enough.",
        "Explain why in your terms («we prepare the produce for you»): guests accept it more easily.",
      ],
      related: ["communications", "reservations", "widget"],
      keywords: ["no show", "no-show", "deposit", "prepayment", "stripe", "card", "fee", "penalty", "cancellation", "terms"],
    },
    {
      id: "widget",
      slug: "widget",
      category: "setup",
      title: "Widget: customise it and add it to your website",
      description: "Colours, logo, language and the details you ask for; direct link, script, floating button, iframe and QR code.",
      roles: ["owner", "manager"],
      purpose: "Let guests book directly, commission-free, from your website, Instagram, Google or a QR code on the table.",
      sections: [
        {
          id: "personalizar",
          h: "Customise the look",
          blocks: [
            {
              steps: [
                "Go to [Ajustes › Widget y canales](/dashboard/settings/widget) (settings › widget and channels).",
                "In **Apariencia** (appearance), pick a palette (Clásico, Terracota, Oliva, Noche) or set **Color principal** (main colour), **Texto de los botones** (button text), **Fondo** (background) and **Texto** (text).",
                "Choose the **Tipografía** (font), **Redondeo de esquinas** (corner radius) and upload your logo with **Subir logo**.",
                "Check the result in **Vista previa en vivo** (live preview, desktop or mobile) and click **Guardar cambios**.",
              ],
            },
          ],
        },
        {
          id: "idiomas",
          h: "Languages and welcome message",
          blocks: [
            "In **Idioma y bienvenida**, choose the **Idioma por defecto** (default language): Español, Català or English. Guests can switch, and you can force one by adding `?lang=en`, `?lang=es` or `?lang=ca` to the link.",
            "The **Mensaje de bienvenida** (welcome message, up to 280 characters) appears above the form.",
          ],
        },
        {
          id: "datos",
          h: "Details you ask for",
          blocks: [
            "Name and email are always required. You can turn on **Teléfono obligatorio** (phone required), **Alergias e intolerancias** (allergies), **Ocasión** (occasion), **Notas para el restaurante** (notes) and **Código descuento** (discount code).",
          ],
        },
        {
          id: "incrustar",
          h: "Add it to your website and social media",
          blocks: [
            "In **Canales: añade el widget a tu web** each option has its own **Copiar** (copy) button:",
            {
              list: [
                "**Enlace directo** (direct link): for Instagram, WhatsApp, emails or Google Business.",
                "**Script (recomendado)**: paste it on the page where you want the form (e.g. «Bookings»). It adjusts its own height.",
                "**Botón flotante** (floating button): type the **Texto del botón flotante** (button text) and paste the code before `</body>`. A fixed button appears in the corner and opens the widget.",
                "**Iframe**: for website builders that don't allow scripts (Wix, Squarespace…).",
                "**Código QR**: download it as **PNG** or **SVG (imprenta)** (for print) for tables, menus or your window.",
              ],
            },
            "If someone else runs your website, send them the code as is. **Abrir widget** opens your real booking page.",
          ],
        },
        {
          id: "google",
          h: "«Reserve» button on Google",
          blocks: [
            {
              steps: [
                "Copy the **Enlace directo**.",
                "Go to business.google.com with the account that manages your listing.",
                "Click «Edit profile» → «More» → «Bookings» (or «Booking links») and paste your link.",
                "Save. Google may take a few days to show the button.",
              ],
            },
          ],
        },
      ],
      tips: [
        "The code uses your saved settings: if you change colours, you don't need to paste it again.",
        "Make a test booking from your phone after adding it.",
      ],
      related: ["getting-started", "availability", "policies"],
      keywords: ["embed", "website", "wordpress", "wix", "instagram", "qr", "button", "iframe", "script", "language", "catalan", "spanish", "google maps"],
    },
    {
      id: "reservations",
      slug: "todays-bookings",
      category: "service",
      title: "Today's bookings: Resumen, Reservas and Host view",
      description: "See today's service, the latest and upcoming bookings, and change each booking's status.",
      roles: ["owner", "manager", "host"],
      purpose: "See at a glance who's coming and what needs approving, and run the service from a phone or tablet.",
      sections: [
        {
          id: "resumen",
          h: "Today's overview",
          blocks: [
            "When you open the dashboard you'll see the **Resumen** (overview): each service's occupancy today, **Próxima hora** (next hour), **Sentados ahora** (seated now), **Quedan hoy** (still to come today) and **Grupos por validar** (groups to approve).",
            "**Alertas** flags over-booking, tables assigned twice, bookings without a table or not reconfirmed, allergies and VIP guests.",
            "Shortcuts: **Nueva reserva** (new phone booking), **Walk-in** and **Abrir sala** (open floor).",
          ],
        },
        {
          id: "reservas",
          h: "Reservas: Hoy, Recién entradas and Próximas",
          blocks: [
            {
              list: [
                "**Recién entradas** (just in): bookings created in the last 48 hours, for any date.",
                "**Hoy** (today): the day's bookings. Use the date picker and **Filtrar** to see another day.",
                "**Próximas** (upcoming): all future bookings grouped by day.",
              ],
            },
            "Tap a booking to see its details: guests, service, source, table, code, notes, allergies, who's serving it (**Atendido por**) and the emails the guest has received.",
          ],
        },
        {
          id: "host",
          h: "Host view",
          blocks: [
            "**Host** shows today's service, designed for the tablet at the door: occupancy per service at the top (tap one to filter) and two tabs, **Timeline** (list by time) and **Mapa** (live floor plan).",
            "Each booking shows time, name, guests, table, alerts (allergies, VIP…) and the buttons to change its status.",
          ],
        },
        {
          id: "estados",
          h: "Booking statuses",
          blocks: [
            {
              list: [
                "**Grupo solicitado**: group request waiting for your approval.",
                "**Pendiente**: online booking waiting to be approved.",
                "**Confirmada**: confirmed.",
                "**Llega tarde**: running late; set by hand, or automatically 15 minutes after the booking time («sin marcar: pasada la hora»).",
                "**Ha llegado**: arrived, waiting for a table.",
                "**Sentados**: seated.",
                "**Mesa liberada**: they've left and the table is free again.",
                "**Cancelada** (cancelled) and **No show**.",
              ],
            },
            "Change the status with the booking's buttons: **Confirmar**, **Ha llegado**, **Sentar** (seat), **Liberar mesa** (free table), **No show**, **Cancelar**…",
            { note: "Marking **No show** adds it to the guest's history and, if they left a card guarantee, charges the fee. If you make a mistake, you can move it to **Ha llegado** or **Sentar**." },
          ],
        },
      ],
      tips: [
        "Free the table as soon as guests leave: the floor plan and online availability update instantly.",
        "Turn on push notifications to hear about every new booking without checking the dashboard.",
      ],
      related: ["floor-plan", "guests", "account"],
      keywords: ["today", "service", "timeline", "host", "status", "confirm", "arrival", "seat", "no show", "cancel", "pending", "group"],
    },
    {
      id: "floor-plan",
      slug: "floor-plan",
      category: "service",
      title: "Floor plan: editor and live mode",
      description: "Draw areas and tables, set up table combinations for groups and, during service, seat walk-ins and move tables.",
      roles: ["owner", "manager", "host"],
      rolesNote: "The whole team uses **En vivo** (live); only owners and managers can use the **Editor**.",
      purpose: "See every table's status in real time and make sure bookings go to tables that really exist.",
      sections: [
        {
          id: "editor",
          h: "Draw the plan (Editor)",
          blocks: [
            {
              steps: [
                "Go to [Mapa de sala](/dashboard/floor-plan) (floor plan) and click **Editor**.",
                "If there are no areas yet, click **Crear primera zona** (create first area). **+ Zona** adds more (terrace, bar…).",
                "Add tables with the **Mesa** buttons: Cuadrada (square), Redonda (round), Rectangular or Barra / taburete (bar stool). Drag them into place.",
                "Tap a table to change its **Nombre** (name), **Forma** (shape), **Mín. pax**, **Máx. pax** and whether it's **Reservable online**.",
                "Add walls, bar, doors, columns, plants or labels with the **Sala** buttons. They're decorative.",
                "Click **Guardar** (save). The plan appears immediately in **En vivo** and the Host view.",
              ],
            },
            "Shortcuts: Ctrl+Z undo, Ctrl+D duplicate, Delete removes and the arrow keys move. **Varias** (multiple, or Shift + click) selects several tables.",
          ],
        },
        {
          id: "combinaciones",
          h: "Table combinations for groups",
          blocks: [
            {
              steps: [
                "In the editor, select the tables you push together for groups (**Varias** or Shift + click).",
                "Click **Unir N mesas** (join N tables).",
                "In **Combinaciones para grupos**, set the name, **Mín. pax** and **Máx. pax**. To undo it, **Separar mesas**.",
                "Click **Guardar**.",
              ],
            },
            "The system can then offer and assign the combination to a group that won't fit at one table.",
          ],
        },
        {
          id: "en-vivo",
          h: "Live mode (En vivo)",
          blocks: [
            "At the top, pick the service (or **Todo el día**, all day) and see how many tables are **Libres** (free), **Reservadas** (booked), **Ocupadas** (occupied) and **Bloqueadas** (blocked), and how many guests are **En sala** (in the room). It refreshes every 10 seconds.",
            "Tap a table to see who's there, the next booking and the actions. You can also **Bloquear mesa** (block table) so it isn't assigned or offered.",
            "The side list has three tabs: **Sin mesa** (no table), **Próximas** (upcoming) and **En sala** (seated).",
          ],
        },
        {
          id: "walk-in",
          h: "Seat a walk-in",
          blocks: [
            {
              steps: [
                "Click **Walk-in** (or tap a free table → **Sentar walk-in**).",
                "Set the **Personas** (guests) and tap the table or tables on the plan (or pick a suggestion).",
                "Optionally add a name, phone number and note.",
                "Click **Sentar N en …** (seat N at …). They go straight in as seated.",
              ],
            },
          ],
        },
        {
          id: "reasignar",
          h: "Assign or move a table",
          blocks: [
            {
              steps: [
                "Tap the booking (on the table or in the list) and click **Asignar mesa** (assign) or **Cambiar de mesa** (move).",
                "Pick a suggestion (the best one has a ✦; it may be a combination) and click **Asignar**, or tap tables on the plan.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Use short names that are easy to say out loud: «T4», «Bar 2».",
        "Mark the tables you want to keep for walk-ins as not bookable online.",
      ],
      related: ["availability", "reservations"],
      keywords: ["floor", "tables", "room", "areas", "terrace", "combine", "join tables", "walk-in", "no booking", "move table", "block table"],
    },
    {
      id: "guests",
      slug: "guests",
      category: "customers",
      title: "Guests (CRM): profile, allergies, tags and GDPR",
      description: "Each guest's 360º profile, allergies, automatic tags, duplicates, import/export and GDPR rights.",
      roles: ["owner", "manager", "host"],
      rolesNote: "Floor staff (host) can view profiles and add notes. Editing, tagging, merging, importing, exporting and anonymising is for owners and managers.",
      purpose: "Know every guest (visits, likes, allergies) and look after their privacy as GDPR requires.",
      sections: [
        {
          id: "lista",
          h: "The guest list",
          blocks: [
            "Guests are created automatically with each booking. In [Clientes](/dashboard/guests) (guests), search by name, phone, email or company and filter by consent, allergies, tags, visits, no-shows or last visit.",
            "You can also **Añadir cliente** (add guest), **Importar clientes (CSV)** (with a preview and duplicate detection) or **Descargar CSV** (download) with the current filters.",
          ],
        },
        {
          id: "ficha",
          h: "The 360º profile",
          blocks: [
            "Open a guest to see their indicators (**Visitas**, **No-shows**, **Cancelaciones**, **Comensales medios**, **Canal preferido**, spend if you have a POS, first, last and next visit), **Actividad** (activity), **Preferencias** and **Notas internas** (internal notes).",
            "Floor alerts (allergies, VIP, no-shows…) also show on the booking, in the Host view and on the floor plan.",
          ],
        },
        {
          id: "alergias",
          h: "Allergies and preferences",
          blocks: [
            {
              steps: [
                "In the profile, under **Preferencias**, click **Editar preferencias**.",
                "Tick **Alergias (14 alérgenos UE)** (the 14 EU allergens), **Intolerancias**, **Dieta**, **Accesibilidad** and **Ocasiones habituales** (usual occasions).",
                "Under **Mesa y sala**, note preferred area and table or other requests.",
                "Click **Guardar preferencias**.",
              ],
            },
          ],
        },
        {
          id: "etiquetas",
          h: "Automatic tags",
          blocks: [
            "In **Etiquetas automáticas**, guests are tagged automatically from their history: **VIP**, **Habitual** (regular), **En riesgo** (at risk), **Nuevo** (new) and **No-show reincidente** (repeat no-show). Each guest shows why they have it (✦).",
            "A manager can switch each rule on or off, change its thresholds (e.g. VIP from 10 visits) and click **Guardar**.",
          ],
        },
        {
          id: "duplicados",
          h: "Duplicates",
          blocks: [
            {
              steps: [
                "Open **Clientes › Duplicados**: you'll see pairs that look like the same person.",
                "Click **Comparar y fusionar** (compare and merge), choose which profile to keep and which value to keep for each field.",
                "Click **Fusionar en …** (merge into). Bookings, preferences, allergies, notes and spend are combined; the consent kept is the guest's most recent choice.",
              ],
            },
          ],
        },
        {
          id: "rgpd",
          h: "GDPR: export and anonymise",
          blocks: [
            "In the profile, under **Protección de datos** (data protection):",
            {
              list: [
                "**Exportar datos (JSON)**: downloads everything you hold on the guest, to answer an access request.",
                "**Anonimizar**: permanently erases their personal data (right to be forgotten). In the dialog, type ANONIMIZAR to confirm and click **Anonimizar definitivamente**. Bookings are kept for your statistics, without personal data.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Ask your team to record allergies on the profile, not just the booking: they'll show up on future visits.",
        "Review duplicates once a month.",
      ],
      related: ["communications", "reservations"],
      keywords: ["crm", "customers", "diners", "profile", "allergy", "allergens", "intolerance", "vip", "tags", "merge", "import", "csv", "gdpr", "rgpd", "forgotten", "anonymise"],
    },
    {
      id: "communications",
      slug: "messaging-campaigns",
      category: "customers",
      title: "Messaging and campaigns",
      description: "Confirmation, reminder and reconfirmation emails; manual approval; campaigns with consent and unsubscribe.",
      roles: ["owner", "manager"],
      purpose: "Send every guest the right email in your voice, get them to confirm they're coming and invite them back.",
      sections: [
        {
          id: "plantillas",
          h: "Email templates",
          blocks: [
            {
              steps: [
                "Go to [Ajustes › Comunicaciones](/dashboard/settings/communications) (settings › messaging).",
                "Choose an email from the list: **Reserva confirmada** (confirmed), **Reserva recibida** (received), **Solicitud de grupo** (group request), **Reserva validada** (approved), **Reserva modificada** (changed), **Reserva cancelada** (cancelled), **Recordatorio de reconfirmación** (reconfirmation request), **Reserva reconfirmada** (reconfirmed) or **No presentado** (no-show).",
                "Turn it on or off with its switch. Click **Editar** to change **Asunto** (subject) and **Texto** (body).",
                "Use variables such as `{{nombre}}` (name), `{{fecha}}` (date), `{{hora}}` (time), `{{personas}}` (guests) or `{{enlace_gestionar}}` (manage link); they're listed under **Variables disponibles**. You can add an image up to 2 MB.",
                "Click **Guardar correo** (save email). **Restaurar texto por defecto** restores the original.",
              ],
            },
            "Automatic reminders 24 hours and 2 hours before the booking are sent on their own, with fixed text.",
          ],
        },
        {
          id: "validacion",
          h: "Manual approval and groups",
          blocks: [
            {
              list: [
                "**Validar a mano las reservas online** (approve online bookings manually): they arrive as **Pendiente** and the guest gets «Reserva recibida». When you confirm, they get «Reserva validada».",
                "**Solicitud de grupo a partir de (personas)** (group request from X guests): parties of that size or larger arrive as **Grupo solicitado** until you approve them. Empty = off.",
              ],
            },
          ],
        },
        {
          id: "reconfirmacion",
          h: "Reconfirmation",
          blocks: [
            "Tick **Enviar recordatorio de reconfirmación a las reservas confirmadas** and set **Pedir reconfirmación (días antes)** (days before). Guests confirm with one click from the email; the dashboard shows «Reconfirmada» and the **Resumen** alerts you to those not yet reconfirmed.",
            "Click **Guardar ajustes** (save settings).",
          ],
        },
        {
          id: "campanas",
          h: "Campaigns",
          blocks: [
            {
              steps: [
                "Go to [Campañas](/dashboard/campaigns) (campaigns).",
                "Enter a **Nombre** (name), choose the **Segmento** (segment, or **Todos los comensales** for all guests) and, optionally, a **Código promo**.",
                "Tick the channels: **Email**, **SMS** or **WhatsApp**.",
                "Write the **Asunto (email)** and **Mensaje** (message). You can use `{{firstName}}`, `{{venueName}}` and `{{promoCode}}`.",
                "Choose **Programar** (schedule date and time) or **Enviar ahora** (send now) and click **Crear campaña**. With neither, it's saved as a draft.",
              ],
            },
            { note: "Messages only go to guests who agreed to receive them on that channel (the widget checkbox or their profile). Every message includes an unsubscribe link, and anyone who unsubscribes stops receiving them immediately. You must have confirmed your email to send or schedule." },
          ],
        },
      ],
      tips: [
        "Write the way you talk in the restaurant: short, friendly and signed with your name.",
        "For campaigns, start with a small segment (e.g. «En riesgo», at-risk guests) and a specific invitation.",
      ],
      related: ["guests", "policies"],
      keywords: ["email", "template", "reminder", "reconfirm", "approve", "pending", "group", "campaign", "newsletter", "sms", "whatsapp", "consent", "unsubscribe", "promo"],
    },
    {
      id: "team",
      slug: "team-roles",
      category: "business",
      title: "Team, roles and invitations",
      description: "Invite managers and floor staff, choose each person's role and remove access.",
      roles: ["owner"],
      rolesNote: "Only the owner can invite people and change roles. The rest of the team can see the list.",
      purpose: "Give everyone their own login so they only see what they need.",
      sections: [
        {
          id: "roles",
          h: "What each role can do",
          blocks: [
            {
              list: [
                "**Propietario** (owner): full control, including team and settings.",
                "**Encargado** (manager): manages bookings, guests and venue settings; sees analytics, campaigns and promos.",
                "**Sala (solo lectura)** (floor staff / host): runs the floor and bookings; can view settings but not change them, and doesn't see analytics or marketing.",
              ],
            },
          ],
        },
        {
          id: "invitar",
          h: "Invite someone",
          blocks: [
            {
              steps: [
                "Go to [Ajustes › Equipo](/dashboard/settings/team) (settings › team).",
                "In **Invitar al equipo**, enter their **Email** and choose the **Rol** (role).",
                "Click **Invitar**. They'll get a link to create their login (password or Google) or link their existing account. The link expires in 7 days.",
              ],
            },
            "Under **Invitaciones pendientes** (pending invitations) you can **Reenviar** (resend) or **Anular** (revoke) each one.",
            { note: "You must have confirmed your email to send invitations." },
          ],
        },
        {
          id: "cambiar",
          h: "Change a role or remove access",
          blocks: [
            "In the team list, change the role with its selector or click **Quitar acceso** (remove access). A venue always needs at least one owner. For yourself, you'll see **Salir del local** (leave venue).",
          ],
        },
      ],
      tips: ["Create one login per person, not a shared one: you'll know who served each booking."],
      related: ["account", "getting-started"],
      keywords: ["users", "staff", "waiters", "permissions", "role", "invite", "owner", "manager", "host", "access"],
    },
    {
      id: "analytics",
      slug: "analytics",
      category: "business",
      title: "Analytics and CSV export",
      description: "Bookings, covers, occupancy, channels, no-shows and lead time compared with the previous period.",
      roles: ["owner", "manager"],
      purpose: "Understand how your restaurant is doing and decide with data: which days fill up, where bookings come from and where they fall through.",
      sections: [
        {
          id: "periodo",
          h: "Choose the period",
          blocks: [
            "In [Analítica](/dashboard/analytics), choose **Últimos 7 días**, **Últimos 30 días**, **Últimos 90 días** (last 7/30/90 days) or **Este mes** (this month), or set **Desde** and **Hasta** and click **Aplicar** (apply). Everything is compared with the previous period of the same length.",
          ],
        },
        {
          id: "indicadores",
          h: "What you'll see",
          blocks: [
            {
              list: [
                "Indicators: **Reservas** (bookings), **Cubiertos** (covers), **Ocupación** (occupancy), **Tasa de no-show**, **Tasa de cancelación**, **Antelación media** (average lead time), **Tamaño medio de grupo** (average party size), **Clientes nuevos** (new guests) and **Depósitos cobrados** (deposits collected).",
                "**Cubiertos por día** (covers per day) against the previous period.",
                "**Ocupación por franja**: average guests per hour and weekday.",
                "**Canales** (channels), **Nuevos vs recurrentes** (new vs returning), **No-shows por día de la semana** and **Antelación de reserva** (booking lead time).",
              ],
            },
          ],
        },
        {
          id: "csv",
          h: "Export to CSV",
          blocks: [
            "Click **Exportar CSV** to download the chosen period's data and open it in Excel or Google Sheets. To export guests, use **Descargar CSV** in **Clientes**.",
          ],
        },
      ],
      tips: ["Check no-shows by weekday: if one day stands out, ask for reconfirmation or a guarantee on that day only."],
      related: ["policies", "guests"],
      keywords: ["statistics", "reports", "data", "occupancy", "excel", "csv", "export", "channels", "no-show", "kpi"],
    },
    {
      id: "support",
      slug: "faq-contact",
      category: "support",
      title: "FAQ and contact",
      description: "Quick answers to the most common questions and how to reach the Taula Plena team.",
      roles: ["owner", "manager", "host"],
      purpose: "Solve everyday questions and know who to turn to when something isn't working.",
      sections: [
        {
          id: "no-email",
          h: "I haven't received the confirmation email",
          blocks: [
            "Check your spam and promotions folders. Then click **Reenviar email** in the dashboard notice. The link lasts 24 hours: if it has expired, request a new one. More in [Getting started](guide:getting-started#email).",
          ],
        },
        {
          id: "no-horas",
          h: "The widget doesn't offer any times",
          blocks: [
            {
              list: [
                "Check the service is active and has days and hours in [Opening hours and services](guide:schedules#turnos).",
                "Look for a closure, holiday or blocked slot on that day in the exceptions calendar.",
                "Check minimum and maximum notice and pacing in [Availability rules](guide:availability#online).",
                "If you work by tables, make sure there are online-bookable tables for that party size.",
              ],
            },
          ],
        },
        {
          id: "cliente-cancelar",
          h: "How does a guest cancel or change their booking?",
          blocks: [
            "With the link in the emails they receive («manage» or «cancel»). If they cancel, you'll get a «Cancelaciones del cliente» alert if push notifications are on. You can cancel from the booking's detail page.",
          ],
        },
        {
          id: "no-editar",
          h: "I can't edit the settings",
          blocks: [
            "Your role is floor staff (host), which can only view settings. Ask a manager or the owner to change your role in [Team](guide:team#cambiar).",
          ],
        },
        {
          id: "comisiones",
          h: "Do you charge a commission per booking?",
          blocks: ["No. Not for widget bookings nor for the ones you enter yourself."],
        },
        {
          id: "datos",
          h: "Who owns the guest data?",
          blocks: [
            "You do. The restaurant is the data controller and Taula Plena the processor. You can export it whenever you like; see [Guests](guide:guests#rgpd).",
          ],
        },
        {
          id: "contacto",
          h: "Contact us",
          blocks: [
            "Use the form below or email [hola@taulaplena.com](mailto:hola@taulaplena.com). Tell us your restaurant's name and, if you can, the screen you were on and what happened. We reply within one working day.",
          ],
        },
      ],
      tips: ["If something goes wrong, a screenshot helps us fix it faster."],
      related: ["getting-started", "availability", "widget"],
      keywords: ["help", "support", "contact", "problem", "error", "question", "faq", "email", "commission"],
    },
  ],
};
