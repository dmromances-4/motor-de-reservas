import type { HelpLanguagePack } from "./types";

/**
 * Centre d'ajuda en català. El panell de moment és en castellà: els noms de
 * botons i pantalles s'escriuen tal com hi surten.
 */
export const ca: HelpLanguagePack = {
  chrome: {
    basePath: "ajuda",
    metaTitle: "Centre d'ajuda",
    metaDescription:
      "Guies pas a pas per fer servir Taula Plena: alta, horaris, widget, reserves del dia, mapa de sala, clients, campanyes i equip.",
    kicker: "Centre d'ajuda",
    title: "En què t'ajudem?",
    lead: "Guies curtes i pràctiques per posar en marxa el teu restaurant i treballar cada dia amb Taula Plena.",
    searchLabel: "Cerca a l'ajuda",
    searchPlaceholder: "Ex.: festiu, QR, dipòsit, al·lèrgies…",
    searchEmpty: "No hem trobat cap guia. Prova amb una altra paraula o escriu-nos.",
    searchClear: "Esborra la cerca",
    searchResults: (n) => (n === 1 ? "1 guia" : `${n} guies`),
    panelNote:
      "De moment el panell és en castellà: escrivim en **negreta** els noms dels botons i pantalles tal com hi surten.",
    categories: [
      { id: "start", title: "Començar", description: "Alta, assistent i el teu compte." },
      { id: "setup", title: "Configurar el restaurant", description: "Horaris, regles, polítiques i widget." },
      { id: "service", title: "El dia a dia a sala", description: "Reserves del dia, vista Host i mapa de sala." },
      { id: "customers", title: "Clients i comunicacions", description: "CRM, correus i campanyes." },
      { id: "business", title: "Equip i negoci", description: "Rols, invitacions i analítica." },
      { id: "support", title: "Suport", description: "Preguntes freqüents i contacte." },
    ],
    breadcrumbHome: "Ajuda",
    whoCan: "Qui ho pot fer",
    roleNames: { owner: "Propietari", manager: "Encarregat", host: "Sala (host)" },
    purpose: "Per a què serveix",
    tips: "Consells",
    related: "Guies relacionades",
    onThisPage: "En aquesta guia",
    openPanel: "Obrir al panell",
    stillStuck: "Encara tens dubtes?",
    stillStuckBody: "Escriu-nos i et responem en menys d'un dia laborable.",
    contactCta: "Contacta amb nosaltres",
    writeUs: "O escriu a",
    backToHelp: "Tornar a l'ajuda",
    readTime: (min) => `${min} min de lectura`,
  },
  guides: [
    {
      id: "getting-started",
      slug: "primers-passos",
      category: "start",
      title: "Primers passos: alta, correu i assistent",
      description: "Crea el compte, confirma el correu, completa l'assistent de 6 passos i la llista «Primeros pasos».",
      roles: ["owner"],
      rolesNote: "La llista «Primeros pasos» també la veuen els encarregats.",
      purpose:
        "Tenir el teu restaurant rebent reserves en pocs minuts: fitxa, torns, sala, regles i widget, amb tot el que cal per enganxar-ho a la teva web.",
      sections: [
        {
          id: "alta",
          h: "1. Crea el teu compte",
          blocks: [
            {
              steps: [
                "A la web de Taula Plena prem **Prova-ho gratis**.",
                "Tria **Registra't amb Google** o omple **El teu nom**, **Nom del restaurant**, **Email** i **Contrasenya** (mínim 8 caràcters).",
                "Marca la casella «Accepto les condicions del servei i el contracte d'encàrrec del tractament». És obligatòria, també per entrar amb Google.",
                "Prem **Crear compte**. Entraràs directament a l'assistent.",
              ],
            },
            "No cal targeta per començar.",
          ],
        },
        {
          id: "email",
          h: "2. Confirma el teu correu",
          blocks: [
            {
              steps: [
                "Obre el correu que t'hem enviat i prem l'enllaç. Veuràs «Email confirmado».",
                "Si no t'arriba, mira al correu brossa. Al panell, prem **Reenviar email** a l'avís groc **Confirma tu email**.",
              ],
            },
            { note: "L'enllaç caduca al cap de 24 hores. Mentre no el confirmis, no podràs convidar el teu equip ni llançar campanyes." },
            "Si et vas registrar amb Google, el correu ja queda confirmat.",
          ],
        },
        {
          id: "asistente",
          h: "3. L'assistent de 6 passos",
          blocks: [
            {
              steps: [
                "**Tu local**: cerca el teu restaurant a Google per portar adreça, telèfon, fotos i horaris. Si no hi surt, prem «Dalo de alta a mano» i omple **Datos básicos**.",
                "**Datos y turnos**: revisa la fitxa (adreça, telèfon, web, descripció), el tipus de cuina i de local, el preu mitjà, les fotos (la primera és la portada) i els torns de dinar i sopar que et proposem.",
                "**Sala**: tria **Tengo mesas** (recomanat) o **Solo aforo**. Amb taules, indica quantes en tens i de quantes places, o comença amb una plantilla, i prem **Crear mi sala**.",
                "**Reglas**: quant dura una reserva, antelació mínima, fins quan es pot reservar, grup màxim en línia i si vols **Revisar cada reserva antes de confirmarla**.",
                "**Widget**: tria el color principal i puja el teu logo. Prem **Guardar y terminar**.",
                "**¡Listo!**: copia el teu enllaç de reserves i el codi per a la web, descarrega el QR i segueix els passos per al botó «Reservar» de Google. Prem **Ir a mi panel**.",
              ],
            },
            "Pots sortir quan vulguis amb **Terminar más tarde**. Al **Resumen** veuràs «Termina de configurar tu restaurante» amb el botó **Continuar** per seguir on ho havies deixat.",
          ],
        },
        {
          id: "checklist",
          h: "4. La llista «Primeros pasos»",
          blocks: [
            "Al **Resumen** del panell apareix la llista **Primeros pasos** amb sis tasques:",
            {
              list: [
                "**Completa el perfil**: descripció, foto, cuina, adreça i preu.",
                "**Configura el plano de sala**: col·loca les teves taules.",
                "**Invita a tu equipo**.",
                "**Haz una reserva de prueba** des del teu propi widget.",
                "**Conecta tu web**: enganxa el botó de reserves a la teva web i a Google.",
                "**Activa las comunicaciones**: revisa els correus al client.",
              ],
            },
            "Gairebé totes es marquen soles. «Conecta tu web» i «Activa las comunicaciones» es marquen amb **Ya está hecho**.",
            "Per veure com queda el panell amb moviment, prem **Rellenar con reservas de prueba**. Els seus correus són ficticis (@demo.invalid) i mai no se'ls envia res. Quan vulguis, **Borrar datos de ejemplo**.",
            "Pots amagar la llista amb la ✕. Per recuperar-la: **Mi cuenta** → **Volver a mostrar Primeros pasos**.",
          ],
        },
      ],
      tips: [
        "Fes la reserva de prova amb el mòbil, com un client: així veus els correus que reben.",
        "Tot el que poses a l'assistent es pot canviar després a **Ajustes**.",
      ],
      related: ["schedules", "widget", "team"],
      keywords: ["registre", "registrar-se", "crear compte", "onboarding", "verificar", "confirmar correu", "checklist", "dades d'exemple"],
    },
    {
      id: "account",
      slug: "compte",
      category: "start",
      title: "El teu compte: contrasenya, Google i notificacions",
      description: "Canvia la contrasenya, vincula Google i activa els avisos push al mòbil instal·lant el panell com una app.",
      roles: ["owner", "manager", "host"],
      purpose: "Gestionar com entres al panell i rebre un avís al mòbil quan entra o canvia una reserva.",
      sections: [
        {
          id: "contrasena",
          h: "Canviar o crear la contrasenya",
          blocks: [
            {
              steps: [
                "Obre el menú d'usuari (la teva inicial, a dalt a la dreta) → **Mi cuenta**.",
                "A **Cambiar contraseña**, escriu la **Contraseña actual**, la **Nueva contraseña** i repeteix-la.",
                "Prem **Cambiar contraseña**. Es tancaran les teves sessions en altres dispositius.",
              ],
            },
            "Si només entres amb Google, veuràs **Crear contraseña** per poder entrar també amb el teu correu.",
            "L'has oblidat? A la pantalla d'accés prem **¿Has olvidado tu contraseña?** i t'enviarem un enllaç.",
          ],
        },
        {
          id: "google",
          h: "Entrar amb Google",
          blocks: [
            {
              steps: [
                "A **Mi cuenta** → **Inicio de sesión con Google**, prem **Vincular cuenta de Google**.",
                "Tria el teu compte de Google. A partir d'ara entraràs amb un clic.",
              ],
            },
            "Per **Desvincular** Google cal que abans tinguis una contrasenya.",
          ],
        },
        {
          id: "push",
          h: "Notificacions push al mòbil",
          blocks: [
            {
              steps: [
                "Obre el panell al navegador del mòbil.",
                "Instal·la'l com una app. A l'iPhone/iPad: **Compartir** → **Afegir a la pantalla d'inici** i obre'l des de la icona (a l'iPhone les notificacions només funcionen així). A Android, el navegador ofereix «Instal·lar l'aplicació» o «Afegir a la pantalla d'inici».",
                "Prem el botó de la campana de la capçalera → **Activar en este dispositivo** i accepta el permís.",
                "A **Avisarme de** tria què vols rebre: **Nuevas reservas**, **Cancelaciones del cliente**, **Solicitudes pendientes de validar** i **Modificaciones**.",
                "Comprova que funciona amb **Enviar prueba**.",
              ],
            },
            { note: "Si posa «Bloqueadas», permet les notificacions per a aquest lloc a la configuració del navegador o del telèfon." },
          ],
        },
      ],
      tips: [
        "Activa les notificacions a cada dispositiu que facis servir (mòbil, tauleta de sala…): es desen per dispositiu.",
      ],
      related: ["team", "reservations"],
      keywords: ["contrasenya oblidada", "password", "login", "accés", "push", "avisos", "app", "pwa", "iphone", "android", "instal·lar"],
    },
    {
      id: "schedules",
      slug: "horaris-torns-excepcions",
      category: "setup",
      title: "Horaris, torns i excepcions",
      description: "Defineix els torns (dinar, sopar…) i marca tancaments, festius, horaris especials, esdeveniments i bloquejos de franja.",
      roles: ["owner", "manager"],
      rolesNote: "Sala (host) veu els horaris només en lectura.",
      purpose:
        "Decidir quins dies i a quines hores es pot reservar. La setmana tipus es repeteix; les excepcions només canvien un dia concret.",
      sections: [
        {
          id: "turnos",
          h: "Crear i editar torns",
          blocks: [
            {
              steps: [
                "Ves a [Ajustes › Horarios y turnos](/dashboard/settings/schedules).",
                "A **Semana tipo**, al costat d'«Añadir servicio:», prem **Comida**, **Cena**, **Brunch** o **Personalizado**.",
                "A la fitxa del servei, ajusta **Nombre**, **Duración por defecto (min)**, **Intervalo entre horas** i el color.",
                "A **Franjas por día**, marca els dies oberts i posa **Desde**, **Hasta** i, si vols, **Última reserva** (buit = automàtica). **Copiar a todos** repeteix l'horari d'un dia a tota la setmana.",
                "Prem **Guardar servicio**.",
              ],
            },
            "Amb l'interruptor **Servicio activo** deixes d'oferir un torn sense perdre'n la configuració. Les fletxes canvien l'ordre en què apareixen.",
          ],
        },
        {
          id: "excepciones",
          h: "Tancaments, festius i dies especials",
          blocks: [
            {
              steps: [
                "Al **Calendario de excepciones**, toca el dia.",
                "Prem **+ Excepción** i tria el **Tipo**: **Cierre**, **Festivo**, **Horario especial** o **Evento**.",
                "A **Afecta a**, deixa **Todos los servicios** o tria'n un (p. ex. tancar només el sopar).",
                "Escriu el **Motivo** (el veurà l'equip). Per a «Horario especial» i «Evento» indica **Desde**, **Hasta** i **Últ. reserva**.",
                "En un **Evento** pots activar **Cerrar reservas online**: només l'equip podrà reservar aquell dia.",
                "Prem **Guardar**.",
              ],
            },
            { note: "Les excepcions manen sobre la setmana tipus només aquell dia. Les reserves que ja existien no es cancel·len soles: revisa-les a **Reservas**." },
          ],
        },
        {
          id: "bloqueos",
          h: "Bloquejar una franja",
          blocks: [
            "Per tallar les reserves en un tram concret (p. ex. de 21:00 a 22:00 per un grup gran):",
            {
              steps: [
                "Toca el dia al calendari i prem **+ Bloquear franja**.",
                "Indica **Desde**, **Hasta**, el **Servicio** (o **Todos**) i el **Motivo**.",
                "Prem **Bloquear**. Per treure'l, fes servir la paperera del bloqueig.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Marca els festius de l'any d'una vegada a l'inici de la temporada.",
        "Si un torn comença a les 20:00 però la cuina tanca a les 23:00, posa l'**Última reserva** a les 22:30.",
      ],
      related: ["availability", "reservations"],
      keywords: ["horari", "serveis", "dinar", "sopar", "tancat", "vacances", "nadal", "festiu", "esdeveniment privat", "bloqueig"],
    },
    {
      id: "availability",
      slug: "regles-disponibilitat",
      category: "setup",
      title: "Regles de disponibilitat i llista d'espera",
      description: "Aforament, durada per grup, antelació, màxim en línia, control d'entrades, taules per a walk-in i llista d'espera.",
      roles: ["owner", "manager"],
      rolesNote: "Sala (host) veu les regles només en lectura.",
      purpose:
        "Que mai no entrin més reserves de les que pots atendre i que la cuina no se saturi, guardant lloc per a qui arriba sense reserva.",
      sections: [
        {
          id: "aforo",
          h: "Aforament del local",
          blocks: [
            {
              steps: [
                "Ves a [Ajustes › Disponibilidad y reglas](/dashboard/settings/availability).",
                "A **Cómo se controla el aforo** tria **Por mesas** (assigna taula automàticament amb el teu plànol de sala) o **Por cubiertos (simple)**.",
                "Revisa **Aforo total (cubiertos)**, **Máx. comensales por reserva**, **Intervalo entre horas del local** i **Margen entre reservas (min)**, el temps per recollir i parar la taula.",
              ],
            },
          ],
        },
        {
          id: "duracion",
          h: "Durada segons la mida del grup",
          blocks: [
            "Els grups grans ocupen la taula més temps. A **Duración según tamaño del grupo** prem **Añadir tramo** i indica **De**, **A** (buit = «o més») persones i els **Minutos**. Exemple: d'1 a 2 → 90 min; de 7 o més → 150 min.",
            "Si una mida no encaixa en cap tram, es fa servir la durada del servei.",
          ],
        },
        {
          id: "online",
          h: "Regles de la reserva en línia",
          blocks: [
            {
              list: [
                "**Antelación mínima**: evita reserves d'última hora (p. ex. «2 horas»).",
                "**Antelación máxima (días)**: fins quan es pot reservar al calendari.",
                "**Máx. comensales online**: els grups més grans veuran el teu telèfon per trucar.",
              ],
            },
            "Aquestes regles només afecten el widget, el marketplace i els canals. Des del panell, l'equip se les pot saltar.",
          ],
        },
        {
          id: "entradas",
          h: "Control d'entrades per torn",
          blocks: [
            "A **Aforo por turno y control de entradas** limites, per a cada servei, l'**Aforo del turno (cubiertos)**, els **Cubiertos por franja** i les **Reservas por franja**. Buit = sense límit.",
            "Exemple: amb 12 coberts per franja, a les 21:00 no entraran més de 12 persones encara que quedin taules lliures. Només afecta les reserves en línia.",
          ],
        },
        {
          id: "walk-in",
          h: "Taules reservades per a walk-in i telèfon",
          blocks: [
            "A **Reservado para walk-in y teléfono**:",
            {
              list: [
                "Amb aforament **Por mesas**: desmarca les taules que no vols oferir en línia. Passaran a «solo walk-in».",
                "Amb aforament **Por cubiertos**: indica els **Cubiertos que no se ofrecen online**.",
              ],
            },
            "També ho pots marcar taula a taula a l'editor del mapa de sala amb **Reservable online**.",
          ],
        },
        {
          id: "lista-espera",
          h: "Llista d'espera",
          blocks: [
            "Activa **Lista de espera**. Quan no hi hagi lloc, el widget oferirà «Apuntar-me a la llista d'espera» amb una hora preferida.",
            "Les dades del client queden desades a **Clientes**. De moment la llista no té una pantalla pròpia al panell i l'avís que s'ha alliberat una taula el dona el teu equip.",
          ],
        },
        {
          id: "guardar",
          h: "Desar",
          blocks: ["Prem **Guardar cambios** a la barra inferior. **Descartar** desfà el que no hagis desat."],
        },
      ],
      tips: [
        "Comença amb un control d'entrades moderat i ajusta'l després d'un parell de serveis mirant l'**Analítica**.",
        "Guarda almenys una o dues taules per a walk-in si tens molt de pas pel carrer.",
      ],
      related: ["schedules", "floor-plan", "policies"],
      keywords: ["aforament", "capacitat", "coberts", "overbooking", "antelació", "grup màxim", "durada", "franja", "walk-in", "llista d'espera"],
    },
    {
      id: "policies",
      slug: "politiques-diposits",
      category: "setup",
      title: "Polítiques, dipòsits i targeta en garantia",
      description: "Cancel·lació gratuïta, dipòsit per persona o targeta en garantia amb Stripe, i les condicions que accepta el client.",
      roles: ["owner", "manager"],
      purpose: "Reduir els no-shows i deixar clares les teves condicions abans que el client confirmi la reserva.",
      sections: [
        {
          id: "cancelacion",
          h: "Cancel·lació",
          blocks: [
            "A [Ajustes › Políticas y depósitos](/dashboard/settings/policies) indica **Cancelación gratuita hasta (horas antes)**. 0 = es pot cancel·lar en qualsevol moment. Es mostra al widget i als correus.",
          ],
        },
        {
          id: "garantia",
          h: "Garantia de la reserva",
          blocks: [
            {
              steps: [
                "A **Garantía de la reserva** tria **Sin garantía**, **Tarjeta en garantía** o **Depósito por persona**.",
                "Amb dipòsit: indica el **Depósito por persona (€)**. Es cobra en reservar i es descompta del compte.",
                "Amb targeta: indica la **Penalización por no-show, por persona (€)**. La targeta es desa amb Stripe i només es cobra si marques la reserva com a **No show**.",
                "A **¿Cuándo se pide?** tria **Todas las reservas**, **Solo grupos** (a partir de X persones) o **Solo fechas concretas** (p. ex. Cap d'Any).",
                "Revisa la frase **Lo que verá el cliente** i prem **Guardar cambios**.",
              ],
            },
            { note: "Els pagaments van amb Stripe a través de Taula Plena. Si veus l'avís «Stripe no está configurado en este servidor», escriu-nos abans d'activar la garantia: sense Stripe, els clients a qui se'ls demani no podran acabar la reserva en línia." },
          ],
        },
        {
          id: "condiciones",
          h: "Condicions de la reserva",
          blocks: [
            "A **Condiciones de la reserva** escriu el text que el client ha de llegir i acceptar al widget (màx. 2.000 caràcters). Deixa'l buit per no demanar acceptació.",
          ],
        },
        {
          id: "validacion",
          h: "Validar reserves a mà i sol·licituds de grup",
          blocks: [
            "Si prefereixes aprovar cada reserva, o els grups grans, es configura a [Ajustes › Comunicaciones](/dashboard/settings/communications): consulta [Comunicacions i campanyes](guide:communications#validacion).",
          ],
        },
      ],
      tips: [
        "Demana garantia només on fa mal: grups i dates assenyalades. Al dia a dia, els recordatoris i la reconfirmació solen ser suficients.",
        "Explica el motiu a les condicions («preparem el producte per a tu»): el client ho accepta millor.",
      ],
      related: ["communications", "reservations", "widget"],
      keywords: ["no show", "no-show", "fiança", "paga i senyal", "prepagament", "stripe", "targeta", "penalització", "cancel·lació", "condicions"],
    },
    {
      id: "widget",
      slug: "widget",
      category: "setup",
      title: "Widget: personalitzar i incrustar a la teva web",
      description: "Colors, logo, idioma i dades que es demanen; enllaç directe, script, botó flotant, iframe i QR.",
      roles: ["owner", "manager"],
      purpose: "Que els teus clients reservin directament, sense comissions, des de la teva web, Instagram, Google o una taula amb QR.",
      sections: [
        {
          id: "personalizar",
          h: "Personalitzar l'aspecte",
          blocks: [
            {
              steps: [
                "Ves a [Ajustes › Widget y canales](/dashboard/settings/widget).",
                "A **Apariencia**, tria una paleta (Clásico, Terracota, Oliva, Noche) o ajusta **Color principal**, **Texto de los botones**, **Fondo** i **Texto**.",
                "Tria la **Tipografía**, el **Redondeo de esquinas** i puja el teu logo amb **Subir logo**.",
                "Mira el resultat a **Vista previa en vivo** (escriptori o mòbil) i prem **Guardar cambios**.",
              ],
            },
          ],
        },
        {
          id: "idiomas",
          h: "Idiomes i benvinguda",
          blocks: [
            "A **Idioma y bienvenida** tria l'**Idioma por defecto**: Español, Català o English. El client el pot canviar, i tu el pots forçar afegint `?lang=ca`, `?lang=es` o `?lang=en` a l'enllaç.",
            "El **Mensaje de bienvenida** (fins a 280 caràcters) apareix a sobre del formulari.",
          ],
        },
        {
          id: "datos",
          h: "Dades que es demanen",
          blocks: [
            "El nom i el correu sempre són obligatoris. Pots activar **Teléfono obligatorio**, **Alergias e intolerancias**, **Ocasión**, **Notas para el restaurante** i **Código descuento**.",
          ],
        },
        {
          id: "incrustar",
          h: "Posar-lo a la web i a les xarxes",
          blocks: [
            "A **Canales: añade el widget a tu web** cada opció té el seu botó **Copiar**:",
            {
              list: [
                "**Enlace directo**: per a Instagram, WhatsApp, correus o Google Business.",
                "**Script (recomendado)**: enganxa'l a la pàgina on vulguis el formulari (p. ex. «Reserves»). S'ajusta sol d'alçada.",
                "**Botón flotante**: escriu el **Texto del botón flotante** i enganxa el codi abans de `</body>`. Surt un botó fix a la cantonada que obre el widget.",
                "**Iframe**: per a webs que no permeten scripts (Wix, Squarespace…).",
                "**Código QR**: descarrega'l en **PNG** o **SVG (imprenta)** per a taules, carta o aparador.",
              ],
            },
            "Si la web te la porta una altra persona, envia-li el codi tal qual. Amb **Abrir widget** veus la pàgina de reserves real.",
          ],
        },
        {
          id: "google",
          h: "Botó «Reservar» a Google",
          blocks: [
            {
              steps: [
                "Copia l'**Enlace directo**.",
                "Entra a business.google.com amb el compte que gestiona la teva fitxa.",
                "Prem «Edita el perfil» → «Més» → «Reserves» (o «Enllaços de reserva») i enganxa el teu enllaç.",
                "Desa. Google pot trigar uns dies a mostrar el botó.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Els codis fan servir la configuració desada: si canvies colors, no cal tornar-los a enganxar.",
        "Fes una reserva de prova des del mòbil després d'enganxar-lo.",
      ],
      related: ["getting-started", "availability", "policies"],
      keywords: ["incrustar", "embed", "web", "wordpress", "wix", "instagram", "qr", "botó", "iframe", "script", "idioma", "català", "anglès", "google maps"],
    },
    {
      id: "reservations",
      slug: "reserves-del-dia",
      category: "service",
      title: "Reserves del dia: Resumen, Reservas i vista Host",
      description: "Com veure el servei d'avui, les reserves acabades d'entrar i les properes, i canviar l'estat de cada reserva.",
      roles: ["owner", "manager", "host"],
      purpose: "Saber d'un cop d'ull qui ve, què falta validar i portar el servei al dia des del mòbil o la tauleta.",
      sections: [
        {
          id: "resumen",
          h: "Resum d'avui",
          blocks: [
            "En entrar al panell veuràs el **Resumen**: l'ocupació de cada servei d'avui, **Próxima hora**, **Sentados ahora**, **Quedan hoy** i **Grupos por validar**.",
            "**Alertas** t'avisa de sobreocupació, taules assignades dues vegades, reserves sense taula o sense reconfirmar, al·lèrgies i clients VIP.",
            "Accessos ràpids: **Nueva reserva** (per telèfon), **Walk-in** i **Abrir sala**.",
          ],
        },
        {
          id: "reservas",
          h: "Reservas: Hoy, Recién entradas i Próximas",
          blocks: [
            {
              list: [
                "**Recién entradas**: les reserves creades les últimes 48 h, siguin per al dia que siguin.",
                "**Hoy**: les del dia. Amb el selector de data i **Filtrar** en veus un altre dia.",
                "**Próximas**: totes les reserves futures agrupades per dia.",
              ],
            },
            "Toca una reserva per veure'n el detall: comensals, servei, origen, taula, codi, notes, al·lèrgies, qui l'atén (**Atendido por**) i els correus que ha rebut el client.",
          ],
        },
        {
          id: "host",
          h: "Vista Host",
          blocks: [
            "A **Host** tens el servei d'avui pensat per a la tauleta de l'entrada: a dalt l'ocupació per servei (toca'n un per filtrar) i dues pestanyes, **Timeline** (llista per hora) i **Mapa** (el plànol en viu).",
            "Cada reserva mostra hora, nom, persones, taula, avisos (al·lèrgies, VIP…) i els botons per canviar l'estat.",
          ],
        },
        {
          id: "estados",
          h: "Estats d'una reserva",
          blocks: [
            {
              list: [
                "**Grupo solicitado**: grup pendent que l'aprovis.",
                "**Pendiente**: reserva en línia pendent de validar.",
                "**Confirmada**.",
                "**Llega tarde**: es marca a mà, o sola quan passen 15 minuts de l'hora («sin marcar: pasada la hora»).",
                "**Ha llegado**: és al local, esperant taula.",
                "**Sentados**.",
                "**Mesa liberada**: han marxat i la taula torna a estar lliure.",
                "**Cancelada** i **No show** (no s'hi va presentar).",
              ],
            },
            "Canvia l'estat amb els botons de la reserva: **Confirmar**, **Ha llegado**, **Sentar**, **Liberar mesa**, **No show**, **Cancelar**…",
            { note: "En marcar **No show** se suma a l'historial del client i, si tenia targeta en garantia, es cobra la penalització. Si t'equivoques, la pots passar a **Ha llegado** o **Sentar**." },
          ],
        },
      ],
      tips: [
        "Allibera la taula tan bon punt marxin: el mapa i la disponibilitat en línia s'actualitzen al moment.",
        "Activa les notificacions push per assabentar-te de cada reserva nova sense mirar el panell.",
      ],
      related: ["floor-plan", "guests", "account"],
      keywords: ["avui", "servei", "timeline", "host", "estat", "confirmar", "arribada", "asseure", "no show", "cancel·lar", "pendent", "grup"],
    },
    {
      id: "floor-plan",
      slug: "mapa-de-sala",
      category: "service",
      title: "Mapa de sala: editor i mode en viu",
      description: "Dibuixa zones i taules, crea combinacions per a grups i, en servei, asseu walk-ins i canvia de taula.",
      roles: ["owner", "manager", "host"],
      rolesNote: "El mode **En vivo** el fa servir tot l'equip; l'**Editor**, només propietaris i encarregats.",
      purpose: "Veure l'estat de cada taula en temps real i que les reserves s'assignin a taules que existeixen de debò.",
      sections: [
        {
          id: "editor",
          h: "Dibuixar el plànol (Editor)",
          blocks: [
            {
              steps: [
                "Ves a [Mapa de sala](/dashboard/floor-plan) i prem **Editor**.",
                "Si no hi ha sales, prem **Crear primera zona**. Amb **+ Zona** n'afegeixes més (Terrassa, Barra…).",
                "Afegeix taules amb els botons de **Mesa**: Cuadrada, Redonda, Rectangular o Barra / taburete. Arrossega-les al seu lloc.",
                "Toca una taula per canviar-ne el **Nombre**, la **Forma**, **Mín. pax**, **Máx. pax** i si és **Reservable online**.",
                "Afegeix parets, barra, portes, columnes, plantes o rètols amb els botons de **Sala**. Són decoratius.",
                "Prem **Guardar**. El plànol apareix al moment a **En vivo** i a la vista Host.",
              ],
            },
            "Dreceres: Ctrl+Z desfà, Ctrl+D duplica, Supr esborra i les fletxes mouen. Amb **Varias** (o Maj + clic) selecciones diverses taules alhora.",
          ],
        },
        {
          id: "combinaciones",
          h: "Combinacions per a grups",
          blocks: [
            {
              steps: [
                "A l'editor, selecciona les taules que ajunteu per a grups (**Varias** o Maj + clic).",
                "Prem **Unir N mesas**.",
                "A **Combinaciones para grupos**, ajusta el nom, **Mín. pax** i **Máx. pax**. Per desfer-la, **Separar mesas**.",
                "Prem **Guardar**.",
              ],
            },
            "Així el sistema pot oferir i assignar la combinació a un grup que no cap en una sola taula.",
          ],
        },
        {
          id: "en-vivo",
          h: "Mode En vivo",
          blocks: [
            "A dalt tries el torn (o **Todo el día**) i veus quantes taules són **Libres**, **Reservadas**, **Ocupadas** i **Bloqueadas**, i quants comensals hi ha **En sala**. S'actualitza sol cada 10 segons.",
            "Toca una taula per veure qui hi ha, la reserva següent i les accions. Des d'aquí també pots **Bloquear mesa** perquè no s'assigni ni s'ofereixi.",
            "La llista lateral té tres pestanyes: **Sin mesa**, **Próximas** i **En sala**.",
          ],
        },
        {
          id: "walk-in",
          h: "Asseure un walk-in",
          blocks: [
            {
              steps: [
                "Prem **Walk-in** (o toca una taula lliure → **Sentar walk-in**).",
                "Indica les **Personas** i toca la taula o taules al plànol (o tria'n una de les suggerides).",
                "Si vols, afegeix nom, telèfon i una nota.",
                "Prem **Sentar N en …**. Entren directament com a asseguts.",
              ],
            },
          ],
        },
        {
          id: "reasignar",
          h: "Assignar o canviar de taula",
          blocks: [
            {
              steps: [
                "Toca la reserva (a la taula o a la llista) i prem **Asignar mesa** o **Cambiar de mesa**.",
                "Tria un dels suggeriments (el millor va marcat amb ✦; pot ser una combinació) i prem **Asignar**, o toca les taules al plànol.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Posa noms curts i fàcils de dir en veu alta: «T4», «Barra 2».",
        "Marca com a no reservables en línia les taules que vulguis guardar per a walk-in.",
      ],
      related: ["availability", "reservations"],
      keywords: ["plànol", "taules", "sala", "zones", "terrassa", "combinar", "ajuntar taules", "walk-in", "sense reserva", "canviar taula", "bloquejar taula"],
    },
    {
      id: "guests",
      slug: "clients",
      category: "customers",
      title: "Clients (CRM): fitxa, al·lèrgies, etiquetes i RGPD",
      description: "La fitxa 360º de cada client, al·lèrgies, etiquetes automàtiques, duplicats, importar/exportar i drets RGPD.",
      roles: ["owner", "manager", "host"],
      rolesNote: "Sala (host) consulta fitxes i afegeix notes. Editar, etiquetar, fusionar, importar, exportar i anonimitzar és de propietaris i encarregats.",
      purpose: "Conèixer cada client (visites, gustos, al·lèrgies) i tenir cura de la seva privacitat com mana el RGPD.",
      sections: [
        {
          id: "lista",
          h: "La llista de clients",
          blocks: [
            "Els clients es creen sols amb cada reserva. A [Clientes](/dashboard/guests) cerca per nom, telèfon, correu o empresa i filtra per consentiment, al·lèrgies, etiquetes, visites, no-shows o última visita.",
            "També pots **Añadir cliente**, **Importar clientes (CSV)** (amb vista prèvia i detecció de duplicats) o **Descargar CSV** amb els filtres actuals.",
          ],
        },
        {
          id: "ficha",
          h: "La fitxa 360º",
          blocks: [
            "En obrir un client veus els seus indicadors (**Visitas**, **No-shows**, **Cancelaciones**, **Comensales medios**, **Canal preferido**, despesa si tens TPV, primera, última i propera visita), l'**Actividad**, les **Preferencias** i les **Notas internas**.",
            "Els avisos per a sala (al·lèrgies, VIP, no-shows…) surten també a la reserva, a la vista Host i al mapa.",
          ],
        },
        {
          id: "alergias",
          h: "Al·lèrgies i preferències",
          blocks: [
            {
              steps: [
                "A la fitxa, a **Preferencias**, prem **Editar preferencias**.",
                "Marca les **Alergias (14 alérgenos UE)**, **Intolerancias**, **Dieta**, **Accesibilidad** i **Ocasiones habituales**.",
                "A **Mesa y sala** anota la zona i la taula preferides o altres indicacions.",
                "Prem **Guardar preferencias**.",
              ],
            },
          ],
        },
        {
          id: "etiquetas",
          h: "Etiquetes automàtiques",
          blocks: [
            "A **Etiquetas automáticas** el sistema marca sol els clients segons el seu historial: **VIP**, **Habitual**, **En riesgo**, **Nuevo** i **No-show reincidente**. Cada client mostra per què la té (✦).",
            "Un encarregat pot activar o desactivar cada regla i canviar-ne els llindars (p. ex. VIP a partir de 10 visites) i prémer **Guardar**.",
          ],
        },
        {
          id: "duplicados",
          h: "Duplicats",
          blocks: [
            {
              steps: [
                "Obre **Clientes › Duplicados**: veuràs les parelles que semblen la mateixa persona.",
                "Prem **Comparar y fusionar**, tria quina fitxa es conserva i quina dada et quedes a cada camp.",
                "Prem **Fusionar en …**. S'uneixen reserves, preferències, al·lèrgies, notes i despesa; el consentiment que queda és el més recent del client.",
              ],
            },
          ],
        },
        {
          id: "rgpd",
          h: "RGPD: exportar i anonimitzar",
          blocks: [
            "A la fitxa, a **Protección de datos**:",
            {
              list: [
                "**Exportar datos (JSON)**: descarrega tot el que guardes del client, per atendre una sol·licitud d'accés.",
                "**Anonimizar**: esborra de manera irreversible les seves dades personals (dret a l'oblit). A la finestra, escriu ANONIMIZAR per confirmar i prem **Anonimizar definitivamente**. Les reserves es conserven per a les teves estadístiques, sense dades personals.",
              ],
            },
          ],
        },
      ],
      tips: [
        "Demana a l'equip que anoti les al·lèrgies a la fitxa, no només a la reserva: així apareixen a les properes visites.",
        "Revisa els duplicats un cop al mes.",
      ],
      related: ["communications", "reservations"],
      keywords: ["crm", "comensals", "fitxa", "al·lèrgia", "al·lèrgens", "intolerància", "vip", "etiquetes", "fusionar", "importar", "csv", "rgpd", "gdpr", "oblit", "anonimitzar"],
    },
    {
      id: "communications",
      slug: "comunicacions-campanyes",
      category: "customers",
      title: "Comunicacions i campanyes",
      description: "Correus de confirmació, recordatoris i reconfirmació; validació manual; campanyes amb consentiment i baixa.",
      roles: ["owner", "manager"],
      purpose: "Que cada client rebi el correu adequat amb el teu to, que confirmi l'assistència i que el puguis convidar a tornar.",
      sections: [
        {
          id: "plantillas",
          h: "Plantilles de correu",
          blocks: [
            {
              steps: [
                "Ves a [Ajustes › Comunicaciones](/dashboard/settings/communications).",
                "Tria un correu de la llista: **Reserva confirmada**, **Reserva recibida**, **Solicitud de grupo**, **Reserva validada**, **Reserva modificada**, **Reserva cancelada**, **Recordatorio de reconfirmación**, **Reserva reconfirmada** o **No presentado**.",
                "Activa'l o desactiva'l amb el seu interruptor. Prem **Editar** per canviar **Asunto** i **Texto**.",
                "Fes servir variables com `{{nombre}}`, `{{fecha}}`, `{{hora}}`, `{{personas}}` o `{{enlace_gestionar}}` (les tens a **Variables disponibles**). Pots afegir una imatge de fins a 2 MB.",
                "Prem **Guardar correo**. **Restaurar texto por defecto** torna a l'original.",
              ],
            },
            "Els recordatoris automàtics 24 h i 2 h abans de la reserva s'envien sols, amb un text fix.",
          ],
        },
        {
          id: "validacion",
          h: "Validació manual i grups",
          blocks: [
            {
              list: [
                "**Validar a mano las reservas online**: entren com a **Pendiente** i el client rep «Reserva recibida». En confirmar-les, rep «Reserva validada».",
                "**Solicitud de grupo a partir de (personas)**: els grups d'aquesta mida o més grans entren com a **Grupo solicitado** fins que els aprovis. Buit = desactivat.",
              ],
            },
          ],
        },
        {
          id: "reconfirmacion",
          h: "Reconfirmació",
          blocks: [
            "Marca **Enviar recordatorio de reconfirmación a las reservas confirmadas** i indica **Pedir reconfirmación (días antes)**. El client confirma amb un clic des del correu; al panell veuràs «Reconfirmada» i al **Resumen** una alerta amb les que encara no s'han reconfirmat.",
            "Prem **Guardar ajustes**.",
          ],
        },
        {
          id: "campanas",
          h: "Campanyes",
          blocks: [
            {
              steps: [
                "Ves a [Campañas](/dashboard/campaigns).",
                "Posa un **Nombre**, tria el **Segmento** (o **Todos los comensales**) i, si vols, un **Código promo**.",
                "Marca els canals: **Email**, **SMS** o **WhatsApp**.",
                "Escriu l'**Asunto (email)** i el **Mensaje**. Pots fer servir `{{firstName}}`, `{{venueName}}` i `{{promoCode}}`.",
                "Tria **Programar** (data i hora) o **Enviar ahora**, i prem **Crear campaña**. Sense cap de les dues es desa com a esborrany.",
              ],
            },
            { note: "Només s'envia a clients que van acceptar comunicacions per aquell canal (la casella del widget o la seva fitxa). Cada missatge porta un enllaç per donar-se de baixa, i qui es dona de baixa deixa de rebre-les al moment. Per enviar o programar has d'haver confirmat el teu correu." },
          ],
        },
      ],
      tips: [
        "Escriu com parles a sala: curt, proper i amb el teu nom.",
        "Per a campanyes, comença per un segment petit (p. ex. clients «En riesgo») amb una invitació concreta.",
      ],
      related: ["guests", "policies"],
      keywords: ["correu", "email", "plantilla", "recordatori", "reconfirmar", "validar", "pendent", "grup", "campanya", "newsletter", "sms", "whatsapp", "consentiment", "baixa", "promo"],
    },
    {
      id: "team",
      slug: "equip-rols",
      category: "business",
      title: "Equip, rols i invitacions",
      description: "Convida encarregats i personal de sala, tria el rol de cadascú i retira accessos.",
      roles: ["owner"],
      rolesNote: "Només el propietari convida i canvia rols. La resta de l'equip veu la llista.",
      purpose: "Que cada persona entri amb el seu propi accés i vegi només el que necessita.",
      sections: [
        {
          id: "roles",
          h: "Què pot fer cada rol",
          blocks: [
            {
              list: [
                "**Propietario** (propietari): control total, inclosos l'equip i els ajustos.",
                "**Encargado** (encarregat): gestiona reserves, clients i ajustos del local; veu analítica, campanyes i promos.",
                "**Sala (solo lectura)** (host): opera la sala i les reserves; veu els ajustos sense editar-los i no veu analítica ni màrqueting.",
              ],
            },
          ],
        },
        {
          id: "invitar",
          h: "Convidar algú",
          blocks: [
            {
              steps: [
                "Ves a [Ajustes › Equipo](/dashboard/settings/team).",
                "A **Invitar al equipo** escriu el seu **Email** i tria el **Rol**.",
                "Prem **Invitar**. Rebrà un enllaç per crear el seu accés (amb contrasenya o Google) o vincular el seu compte. L'enllaç caduca en 7 dies.",
              ],
            },
            "A **Invitaciones pendientes** pots **Reenviar** o **Anular** cada invitació.",
            { note: "Per convidar has d'haver confirmat el teu correu." },
          ],
        },
        {
          id: "cambiar",
          h: "Canviar el rol o treure l'accés",
          blocks: [
            "A la llista de l'equip, canvia el rol amb el seu selector o prem **Quitar acceso**. El local sempre necessita almenys un propietari. Si ets tu, veuràs **Salir del local**.",
          ],
        },
      ],
      tips: ["Crea un accés per persona, no un de compartit: així saps qui atén cada reserva."],
      related: ["account", "getting-started"],
      keywords: ["usuaris", "treballadors", "cambrers", "permisos", "rol", "invitació", "propietari", "encarregat", "host", "accés"],
    },
    {
      id: "analytics",
      slug: "analitica",
      category: "business",
      title: "Analítica i exportar CSV",
      description: "Reserves, coberts, ocupació, canals, no-shows i antelació comparats amb el període anterior.",
      roles: ["owner", "manager"],
      purpose: "Entendre com va el teu restaurant i decidir amb dades: quins dies omples, d'on vénen les reserves i on fallen.",
      sections: [
        {
          id: "periodo",
          h: "Triar el període",
          blocks: [
            "A [Analítica](/dashboard/analytics) tria **Últimos 7 días**, **Últimos 30 días**, **Últimos 90 días** o **Este mes**, o posa **Desde** i **Hasta** i prem **Aplicar**. Tot es compara amb el període anterior de la mateixa durada.",
          ],
        },
        {
          id: "indicadores",
          h: "Què hi veuràs",
          blocks: [
            {
              list: [
                "Indicadors: **Reservas**, **Cubiertos**, **Ocupación**, **Tasa de no-show**, **Tasa de cancelación**, **Antelación media**, **Tamaño medio de grupo**, **Clientes nuevos** i **Depósitos cobrados**.",
                "**Cubiertos por día** davant del període anterior.",
                "**Ocupación por franja**: mitjana de comensals per hora i dia de la setmana.",
                "**Canales**, **Nuevos vs recurrentes**, **No-shows por día de la semana** i **Antelación de reserva**.",
              ],
            },
          ],
        },
        {
          id: "csv",
          h: "Exportar a CSV",
          blocks: [
            "Prem **Exportar CSV** per descarregar les dades del període triat i obrir-les amb Excel o Google Sheets. Per exportar clients, fes servir **Descargar CSV** a **Clientes**.",
          ],
        },
      ],
      tips: ["Mira els no-shows per dia de la setmana: si un dia destaca, demana reconfirmació o garantia només aquell dia."],
      related: ["policies", "guests"],
      keywords: ["estadístiques", "informes", "dades", "ocupació", "excel", "csv", "exportar", "canals", "no-show", "kpi"],
    },
    {
      id: "support",
      slug: "preguntes-i-contacte",
      category: "support",
      title: "Preguntes freqüents i contacte",
      description: "Respostes ràpides als dubtes més habituals i com contactar amb l'equip de Taula Plena.",
      roles: ["owner", "manager", "host"],
      purpose: "Resoldre els dubtes del dia a dia i saber a qui acudir quan alguna cosa no funciona.",
      sections: [
        {
          id: "no-email",
          h: "No m'arriba el correu de confirmació",
          blocks: [
            "Mira al correu brossa i a promocions. Després prem **Reenviar email** a l'avís del panell. L'enllaç dura 24 hores: si ha caducat, demana'n un de nou. Més a [Primers passos](guide:getting-started#email).",
          ],
        },
        {
          id: "no-horas",
          h: "El widget no ofereix hores",
          blocks: [
            {
              list: [
                "Comprova que el servei està actiu i té dies i hores a [Horaris i torns](guide:schedules#turnos).",
                "Revisa si hi ha un tancament, festiu o bloqueig aquell dia al calendari d'excepcions.",
                "Mira l'antelació mínima i màxima i el control d'entrades a [Regles de disponibilitat](guide:availability#online).",
                "Si treballes per taules, comprova que hi ha taules reservables en línia que admetin aquell nombre de persones.",
              ],
            },
          ],
        },
        {
          id: "cliente-cancelar",
          h: "Com cancel·la o canvia un client la seva reserva?",
          blocks: [
            "Amb l'enllaç dels correus que rep («gestionar» o «cancel·lar»). Si cancel·la, t'arriba «Cancelaciones del cliente» si tens activades les notificacions push. Tu pots cancel·lar des del detall de la reserva.",
          ],
        },
        {
          id: "no-editar",
          h: "No puc editar els ajustos",
          blocks: [
            "El teu rol és Sala (host), que només consulta els ajustos. Demana a un encarregat o al propietari que et canviï el rol a [Equip](guide:team#cambiar).",
          ],
        },
        {
          id: "comisiones",
          h: "Cobreu comissió per reserva?",
          blocks: ["No. Ni per les reserves del widget ni per les que introdueixes tu."],
        },
        {
          id: "datos",
          h: "De qui són les dades dels clients?",
          blocks: [
            "Teves. El restaurant és el responsable del tractament i Taula Plena l'encarregat. Les pots exportar quan vulguis; vegeu [Clients](guide:guests#rgpd).",
          ],
        },
        {
          id: "contacto",
          h: "Contacta",
          blocks: [
            "Escriu-nos amb el formulari de sota o a [hola@taulaplena.com](mailto:hola@taulaplena.com). Explica'ns el nom del teu restaurant i, si pots, la pantalla on eres i què ha passat. Responem en menys d'un dia laborable.",
          ],
        },
      ],
      tips: ["Si alguna cosa falla, una captura de pantalla ens ajuda a resoldre-ho abans."],
      related: ["getting-started", "availability", "widget"],
      keywords: ["ajuda", "suport", "contacte", "problema", "error", "dubte", "faq", "correu", "comissió"],
    },
  ],
};
