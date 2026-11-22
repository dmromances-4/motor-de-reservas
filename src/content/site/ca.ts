import type { SiteDictionary } from "./types";

export const ca: SiteDictionary = {
  meta: {
    title: "Taula Plena · Reserves directes sense comissions per a restaurants",
    description:
      "El sistema de reserves que omple el menjador i frena els no-shows: widget propi sense comissions, recordatoris i reconfirmació, garantia amb targeta i la sala en viu. Prova-ho gratis.",
    ogAlt: "Taula Plena: el menjador ple i sense no-shows",
  },
  skipToContent: "Salta al contingut",
  nav: {
    label: "Navegació principal",
    features: "Funcionalitats",
    how: "Com funciona",
    pricing: "Preus",
    faq: "Preguntes",
    contact: "Contacte",
    login: "Accedir",
    cta: "Prova-ho gratis",
    language: "Idioma",
  },
  hero: {
    eyebrow: "Reserves per a restaurants · Fet a Catalunya",
    title: "El menjador ple.",
    titleAccent: "Les cadires, ocupades.",
    lead: "Taula Plena és el sistema de reserves que treballa per al teu restaurant, no per a una plataforma: reserves directes des de la teva web sense comissions, recordatoris que frenen els no-shows i la sala sota control des del mòbil.",
    ctaPrimary: "Prova-ho gratis",
    ctaSecondary: "Veure com funciona",
    trust: ["0 € de comissió per reserva", "Alta en 5 minuts", "Sense permanència"],
  },
  mock: {
    ariaLabel:
      "Exemple del panell de Taula Plena: servei del migdia amb reserves, al·lèrgies i mapa de sala, i el widget de reserves al mòbil",
    panelTitle: "Servei del migdia",
    today: "Avui",
    covers: "Coberts",
    reservations: "Reserves",
    noShows: "No-shows",
    reconfirmed: "Reconfirmada",
    allergy: "Al·lèrgia: gluten",
    regular: "Client habitual",
    deposit: "Garantia amb targeta",
    terrace: "Terrassa",
    room: "Sala",
    widgetTitle: "Reserva taula",
    widgetGuests: "2 persones · dissabte",
    widgetCta: "Confirmar reserva",
    zeroCommission: "Reserva directa · 0 € de comissió",
  },
  problems: {
    kicker: "El dia a dia",
    title: "Sabem on fa mal. Per això ho hem resolt.",
    lead: "Portar un restaurant ja és prou intens perquè les reserves siguin un altre maldecap.",
    before: "Abans",
    after: "Amb Taula Plena",
    items: [
      {
        problem: "Pagues una comissió per cada client que ja t'havia trobat.",
        title: "Comissions de plataformes",
        solution:
          "El widget és teu: a la web, a Instagram i a Google Maps. Cada reserva arriba directa i sense comissió, i el client és teu.",
      },
      {
        problem: "Taules buides a les nou del vespre i ningú que avisi.",
        title: "No-shows",
        solution:
          "Recordatoris automàtics, reconfirmació amb un clic i, quan cal, dipòsit o targeta en garantia. Qui no ve, avisa.",
      },
      {
        problem: "El telèfon sona en ple servei i l'agenda és de paper.",
        title: "El telèfon que no para",
        solution:
          "El 24/7 el fa el widget: hores reals, al moment, a qualsevol hora. L'equip atén la sala, no el telèfon.",
      },
      {
        problem: "Qui seu a la 12? Era al·lèrgic? Ja havia vingut?",
        title: "Sala desordenada",
        solution:
          "Mapa de sala en viu, fitxa de cada client amb al·lèrgies i historial, i tot l'equip veient el mateix des del mòbil.",
      },
    ],
  },
  features: {
    kicker: "Funcionalitats",
    title: "Tot el que necessites per omplir la sala. Res que no facis servir.",
    lead: "Funcionalitats reals, en marxa avui. El que encara no hi és, ho diem.",
    soon: "Properament",
    items: [
      {
        title: "Widget propi, sense comissions",
        desc: "El client tria dia, persones i veu les hores lliures directament (13:00, 13:15…). Amb els teus colors i en català, castellà o anglès. S'insereix a la web amb una línia.",
      },
      {
        title: "Recordatoris i reconfirmació",
        desc: "Confirmació, recordatori i petició de reconfirmació per email, amb plantilles que pots editar. El client gestiona o anul·la la reserva des d'un enllaç.",
      },
      {
        title: "Dipòsits i garantia amb targeta",
        desc: "Per a grups, dates especials o tots els serveis: cobra un dipòsit o demana la targeta en garantia. Pagaments segurs amb Stripe.",
      },
      {
        title: "Mapa de sala en viu i editor",
        desc: "Dibuixa la sala i la terrassa, combina taules i segueix el servei en directe: qui arriba, qui seu, quina taula s'allibera.",
      },
      {
        title: "CRM 360º",
        desc: "Fitxa de cada client amb historial, al·lèrgies, preferències i notes. Etiquetes automàtiques (habitual, VIP, risc de no-show) i fusió de duplicats.",
      },
      {
        title: "Campanyes amb consentiment",
        desc: "Envia novetats per email, SMS o WhatsApp només a qui ho ha acceptat, amb baixa en un clic. El RGPD, fet de sèrie.",
      },
      {
        title: "Analítica",
        desc: "Coberts, reserves per canal, no-shows i ocupació per franja. Compara períodes i exporta-ho a CSV.",
      },
      {
        title: "Equip amb rols",
        desc: "Convida l'equip i decideix qui fa què: propietari, encarregat o sala (només consulta). Avisos al mòbil quan entra una reserva.",
      },
      {
        title: "Alta en 5 minuts",
        desc: "Un assistent et guia: horaris, torns, taules i widget. En acabar, ja pots rebre reserves.",
      },
      {
        title: "Accés amb Google",
        desc: "Entra amb el teu compte de Google o amb email i contrasenya. Sense contrasenyes noves per recordar.",
      },
      {
        title: "Apareix a Google",
        desc: "Botó «Reservar» al teu perfil de Google (Reserve with Google) per rebre reserves des de la cerca i Maps.",
        soon: true,
      },
      {
        title: "Integracions i API",
        desc: "Connecta Taula Plena amb el TPV i les teves eines, i automatitza amb webhooks.",
        soon: true,
      },
    ],
  },
  how: {
    kicker: "Com funciona",
    title: "De zero a reserves en tres passos",
    lead: "Sense instal·lacions, sense formacions eternes i sense trucar a ningú.",
    steps: [
      {
        title: "Dona d'alta el restaurant",
        desc: "Crea el compte i l'assistent et demana el bàsic: horaris, torns, capacitat i taules. Cinc minuts.",
      },
      {
        title: "Personalitza el widget",
        desc: "Colors, idioma, normes de reserva, dipòsits. Enganxa'l a la web, a Instagram o a Google Maps.",
      },
      {
        title: "Rep reserves",
        desc: "Les reserves entren soles, els recordatoris surten sols i tu ho veus tot al panell, també des del mòbil.",
      },
    ],
    cta: "Comença ara, és gratis",
  },
  pricing: {
    kicker: "Preus",
    title: "Clars i sense sorpreses",
    lead: "Comença gratis i, si et convenç, parlem d'un pla a la mida del teu restaurant.",
    plans: [
      {
        name: "Prova gratuïta",
        desc: "Totes les funcionalitats perquè ho provis amb reserves reals.",
        bullets: [
          "Widget de reserves i panell complet",
          "Recordatoris, reconfirmació i CRM",
          "Sense targeta per començar",
          "Sense permanència",
        ],
        cta: "Prova-ho gratis",
        href: "signup",
        highlight: true,
        badge: "Recomanat",
      },
      {
        name: "Parla amb nosaltres",
        desc: "Grups, diversos locals o necessitats especials.",
        bullets: [
          "T'ajudem a migrar clients i reserves",
          "Configuració de sala i widget amb tu",
          "Formació a l'equip",
          "Atenció directa",
        ],
        cta: "Parla amb nosaltres",
        href: "contact",
      },
    ],
    note: "Sense comissions per reserva, mai: pagues pel servei, no per cada client que t'arriba.",
  },
  faq: {
    kicker: "Preguntes freqüents",
    title: "El que ens pregunten sovint",
    items: [
      {
        q: "Cal targeta per provar-ho?",
        a: "No. Crees el compte, configures el restaurant i comences a rebre reserves sense deixar cap dada de pagament.",
      },
      {
        q: "De qui són les dades dels clients?",
        a: "Teves. El restaurant és el responsable del tractament i Taula Plena n'és l'encarregat: només tractem les dades per prestar-te el servei, ho signem en un contracte d'encàrrec (RGPD, art. 28) i pots exportar-les quan vulguis.",
      },
      {
        q: "Puc importar els clients que ja tinc?",
        a: "Sí. Pots importar un CSV amb nom, email, telèfon, al·lèrgies i consentiments, i el sistema detecta duplicats. Si vols, t'ajudem amb la migració.",
      },
      {
        q: "Funciona al mòbil?",
        a: "Sí. El panell està pensat per al mòbil i la tauleta, es pot instal·lar com una app i t'avisa quan entra una reserva nova.",
      },
      {
        q: "Puc posar el widget a la meva web?",
        a: "Sí, amb una línia de codi o amb un enllaç directe. També el pots posar a Instagram, a WhatsApp o al perfil de Google Maps.",
      },
      {
        q: "Com redueix els no-shows?",
        a: "Amb recordatoris automàtics, una petició de reconfirmació abans del servei i, si ho vols, un dipòsit o la targeta en garantia per a les reserves que triïs.",
      },
      {
        q: "Cobreu comissió per reserva?",
        a: "No. Ni per les reserves del widget ni per les que entres tu. Pagues pel servei, no per cada client.",
      },
      {
        q: "Hi ha permanència?",
        a: "No. Pots donar-te de baixa quan vulguis i emportar-te les teves dades.",
      },
      {
        q: "En quins idiomes reserven els clients?",
        a: "El widget està en català, castellà i anglès, i tria l'idioma que hagis configurat o el que demani el client.",
      },
      {
        q: "Puc fer servir Taula Plena si ja tinc una altra plataforma?",
        a: "Sí. Moltes cases comencen posant el widget a la web i deixen la resta de canals com estan. A poc a poc, la reserva directa guanya pes.",
      },
    ],
  },
  contact: {
    kicker: "Contacte",
    title: "Parlem del teu restaurant",
    lead: "Explica'ns com treballes i et respondrem en menys d'un dia laborable. Sense trucades comercials si no les demanes.",
    direct: "Prefereixes començar pel teu compte? Crea'l en cinc minuts.",
    name: "Nom",
    venue: "Restaurant",
    email: "Email",
    phone: "Telèfon",
    message: "Missatge",
    messagePlaceholder: "Quantes places teniu, com gestioneu ara les reserves, què us agradaria millorar…",
    optional: "opcional",
    privacy: "En enviar acceptes que tractem aquestes dades per respondre't, segons la",
    privacyLink: "política de privacitat",
    submit: "Enviar missatge",
    sending: "Enviant…",
    successTitle: "Missatge rebut!",
    success: "Gràcies. Et respondrem al teu email en menys d'un dia laborable.",
    honeypot: "Deixa aquest camp en blanc",
    errors: {
      name: "Escriu el teu nom.",
      venue: "Escriu el nom del restaurant.",
      email: "L'email no és vàlid.",
      phone: "El telèfon no és vàlid.",
      message: "Explica'ns una mica més (mínim 10 caràcters).",
      rateLimited: "Has enviat massa missatges seguits. Torna-ho a provar d'aquí a una estona.",
      generic: "No s'ha pogut enviar el missatge. Torna-ho a provar.",
    },
  },
  footer: {
    tagline: "Reserves directes, sense comissions i sense no-shows.",
    product: "Producte",
    legal: "Legal",
    access: "Accedir",
    explore: "Explora restaurants",
    help: "Ajuda",
    signup: "Crear compte",
    contact: "Contacte",
    legalNotice: "Avís legal",
    terms: "Condicions del servei",
    dpa: "Encàrrec del tractament",
    privacy: "Privacitat",
    rights: "Tots els drets reservats.",
  },
};
