/**
 * CRM demo de La Trattoria: clientes con historial rico (visitas, no-shows,
 * cancelaciones, gasto de TPV, preferencias y alergias, notas fijadas, emails,
 * campaña, cambios de consentimiento), parejas de duplicados para probar la
 * fusión y etiquetas automáticas ya calculadas.
 *
 * Respeta el seed de sala: enriquece los 5 clientes del servicio de hoy (sus
 * avisos se ven en la vista Host) sin tocar sus reservas de hoy.
 */
import type { Prisma, PrismaClient } from "../src/generated/prisma/client";

type Ctx = {
  venueId: string;
  ownerId: string;
  comidaId: string;
  cenaId: string;
  /** Los 5 clientes del servicio de hoy (seed de sala), en orden. */
  floorGuestIds: string[];
};

const DAY = 86_400_000;

// PRNG determinista: la demo sale igual en cada seed.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

type Profile = {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  company?: string;
  lang?: string;
  /** Desfase del cumpleaños respecto a hoy (días), para que salte el aviso. */
  birthdayInDays?: number;
  birthYear?: number;
  anniversaryInDays?: number;
  isVip?: boolean;
  visits: number;
  /** Días desde la última visita. */
  lastVisitDaysAgo: number;
  /** Días entre visitas. */
  every: number;
  noShows?: number;
  cancellations?: number;
  /** Ticket medio de TPV en euros (0 = sin TPV). */
  ticket?: number;
  pax?: [number, number];
  source?: "WIDGET" | "PHONE" | "WALK_IN" | "MARKETPLACE" | "GOOGLE" | "INSTAGRAM";
  upcomingInDays?: number;
  consent?: { email?: boolean; sms?: boolean; whatsapp?: boolean };
  prefs?: Prisma.InputJsonObject;
  allergies?: string;
  notes?: { body: string; pinned?: boolean; daysAgo: number }[];
  manualTags?: string[];
};

const PROFILES: Profile[] = [
  {
    firstName: "Jordi", lastName: "Puig i Ferrer", email: "jordi.puig@example.com", phone: "+34622110011",
    lang: "ca", birthdayInDays: 40, birthYear: 1971, visits: 18, lastVisitDaysAgo: 6, every: 18, ticket: 92,
    pax: [2, 4], source: "PHONE", upcomingInDays: 3, consent: { email: true, whatsapp: true },
    prefs: { preferredZone: "Terraza", preferredTable: "T2", otherNotes: "Vino: Priorat. Agua con gas." },
    notes: [
      { body: "Le gusta que le guardemos la mesa de la esquina de la terraza.", pinned: true, daysAgo: 120 },
      { body: "Trajo a clientes de su empresa; pidió factura a nombre de Puig Assessors.", daysAgo: 45 },
    ],
    manualTags: ["Amigo de la casa"],
  },
  {
    firstName: "Carmen", lastName: "Vidal Ortiz", email: "carmen.vidal@example.com", phone: "+34622110012",
    birthdayInDays: 2, birthYear: 1984, visits: 7, lastVisitDaysAgo: 21, every: 30, ticket: 48, pax: [2, 3],
    source: "WIDGET", upcomingInDays: 2, consent: { email: true },
    prefs: { allergens: ["gluten"], diets: ["celiac"], occasions: ["birthday"] },
    notes: [{ body: "Celíaca estricta: avisar a cocina para evitar contaminación cruzada.", pinned: true, daysAgo: 200 }],
  },
  {
    firstName: "Pedro", lastName: "Navarro Gil", email: "pedro.navarro@example.com", phone: "+34622110013",
    visits: 6, lastVisitDaysAgo: 150, every: 35, ticket: 41, source: "WIDGET", consent: { email: true, sms: true },
  },
  {
    firstName: "Raúl", lastName: "Ortega", phone: "+34622110014", visits: 2, lastVisitDaysAgo: 60, every: 50,
    noShows: 3, cancellations: 1, source: "PHONE",
    notes: [{ body: "Tres no-shows: pedir tarjeta en garantía antes de confirmar.", pinned: true, daysAgo: 20 }],
  },
  {
    firstName: "Lucía", lastName: "Herrera Campos", email: "lucia.herrera@example.com", phone: "+34622110015",
    visits: 1, lastVisitDaysAgo: 5, every: 1, ticket: 35, source: "INSTAGRAM", consent: { email: true },
    prefs: { diets: ["vegan"] },
  },
  {
    firstName: "Sofía", lastName: "Romero", email: "sofia.romero@acmeconsulting.example", phone: "+34622110016",
    company: "Acme Consulting", visits: 9, lastVisitDaysAgo: 12, every: 20, ticket: 64, pax: [4, 8], source: "PHONE",
    upcomingInDays: 9, prefs: { occasions: ["business"], preferredZone: "Salón" },
    notes: [{ body: "Comidas de empresa: siempre factura a Acme Consulting, S.L.", daysAgo: 90 }],
    manualTags: ["Empresa"],
  },
  {
    firstName: "John", lastName: "Smith", email: "john.smith@example.co.uk", phone: "+447700900123", lang: "en",
    visits: 3, lastVisitDaysAgo: 30, every: 100, ticket: 55, source: "GOOGLE",
    prefs: { allergens: ["peanuts", "nuts"] }, allergies: "Anacardos (grave)",
  },
  {
    firstName: "Marina", lastName: "Castro Peña", email: "marina.castro@example.com", phone: "+34622110018",
    anniversaryInDays: 4, visits: 5, lastVisitDaysAgo: 40, every: 60, ticket: 70, source: "WIDGET",
    upcomingInDays: 4, consent: { email: true, sms: true, whatsapp: true },
    prefs: { occasions: ["anniversary", "romantic"], preferredTable: "Mesa junto a la ventana" },
  },
  {
    firstName: "Antonio", lastName: "Méndez", phone: "+34622110019", visits: 11, lastVisitDaysAgo: 9, every: 14,
    ticket: 38, source: "WALK_IN", prefs: { accessibility: ["reduced_mobility"], seatingNotes: "Silla con brazos, lejos del escalón" },
  },
  {
    firstName: "Isabel", lastName: "Fuentes", email: "isabel.fuentes@example.com", phone: "+34622110020",
    visits: 4, lastVisitDaysAgo: 18, every: 25, ticket: 52, pax: [3, 5], source: "WIDGET", consent: { email: true },
    prefs: { highChair: true, intolerances: ["lactose"] },
  },
  // Duplicados para probar la fusión: mismo teléfono con distinto formato.
  {
    firstName: "Laura", lastName: "Gómez Prieto", email: "laura.gomez@example.com", phone: "+34611222333",
    visits: 4, lastVisitDaysAgo: 25, every: 40, ticket: 45, source: "WIDGET", consent: { email: true },
    prefs: { allergens: ["crustaceans"] },
  },
  {
    firstName: "Laura", lastName: "Gomez", phone: "611 22 23 33", visits: 1, lastVisitDaysAgo: 200, every: 1,
    source: "PHONE", notes: [{ body: "Pide siempre mesa tranquila.", daysAgo: 200 }],
  },
  // Mismo buzón de Gmail con punto y alias.
  {
    firstName: "Javier", lastName: "Torres", email: "javier.torres@gmail.com", phone: "+34622110023",
    visits: 3, lastVisitDaysAgo: 33, every: 30, ticket: 40, source: "WIDGET",
  },
  {
    firstName: "Javi", lastName: "Torres", email: "javiertorres+reservas@gmail.com", visits: 1,
    lastVisitDaysAgo: 90, every: 1, source: "MARKETPLACE",
  },
  // Nombre casi igual.
  {
    firstName: "Montserrat", lastName: "Soler Bosch", email: "montse.soler@example.com", visits: 2,
    lastVisitDaysAgo: 70, every: 60, source: "WIDGET",
  },
  {
    firstName: "Montserrat", lastName: "Soler Bosc", phone: "+34622110026", visits: 1, lastVisitDaysAgo: 15,
    every: 1, source: "PHONE",
  },
];

const FILLER_FIRST = ["Pablo", "Nuria", "Sergio", "Alba", "David", "Cristina", "Miguel", "Paula", "Óscar", "Eva", "Rubén", "Teresa"];
const FILLER_LAST = ["Iglesias", "Moreno", "Delgado", "Cabrera", "Serrano", "Molina", "Rey", "Vega", "Pascual", "Blanco", "Lorenzo", "Rovira"];

function birthday(inDays: number, year: number): Date {
  const d = new Date(Date.now() + inDays * DAY);
  return new Date(Date.UTC(year, d.getUTCMonth(), d.getUTCDate()));
}

export async function seedCrm(prisma: PrismaClient, ctx: Ctx) {
  const rand = rng(20261121);
  const now = Date.now();
  const at = (daysAgo: number, dinner: boolean) => {
    const d = new Date(now - daysAgo * DAY);
    // 13:30–14:30 o 20:30–21:30 hora de Madrid (≈ UTC+1 en invierno).
    d.setUTCHours(dinner ? 19 + Math.floor(rand() * 2) : 12 + Math.floor(rand() * 2), rand() < 0.5 ? 30 : 0, 0, 0);
    return d;
  };

  // Etiquetas manuales.
  const tagNames = ["Amigo de la casa", "Empresa", "Prensa", "Alérgico grave"];
  const colors = ["#14b8a6", "#3b82f6", "#ec4899", "#ef4444"];
  const tagIds = new Map<string, string>();
  for (const [i, name] of tagNames.entries()) {
    const t = await prisma.guestTag.create({ data: { venueId: ctx.venueId, name, color: colors[i] } });
    tagIds.set(name, t.id);
  }

  // 1) Clientes del servicio de hoy (sala): avisos visibles en la vista Host.
  const [ana, luis, elena, carlos, marta] = ctx.floorGuestIds;
  const floorUpdates: { id: string; data: Prisma.GuestUpdateInput; history: Partial<Profile> }[] = [
    {
      id: ana,
      data: {
        birthday: birthday(1, 1990),
        preferredLanguage: "es",
        preferences: { allergens: ["nuts", "sesame"], preferredZone: "Terraza" },
        lifetimeSpendCents: 0,
      },
      history: { visits: 6, lastVisitDaysAgo: 28, every: 45, ticket: 44, source: "WIDGET" },
    },
    {
      id: luis,
      data: { isVip: true, company: "Martín & Asociados", preferences: { preferredTable: "M4", otherNotes: "Café solo al final" } },
      history: { visits: 12, lastVisitDaysAgo: 8, every: 20, ticket: 80, source: "PHONE" },
    },
    {
      id: elena,
      data: { preferences: { diets: ["vegan"], highChair: true }, preferredLanguage: "ca" },
      history: { visits: 3, lastVisitDaysAgo: 50, every: 40, ticket: 33, source: "WIDGET" },
    },
    {
      id: carlos,
      data: { preferences: { accessibility: ["wheelchair"], seatingNotes: "Mesa sin taburete, acceso por la rampa" } },
      history: { visits: 2, lastVisitDaysAgo: 100, every: 60, source: "PHONE" },
    },
    {
      id: marta,
      data: { allergies: "Kiwi" },
      history: { visits: 1, lastVisitDaysAgo: 120, every: 1, noShows: 2, source: "PHONE" },
    },
  ];

  type Built = { id: string; p: Partial<Profile> & { visits: number; lastVisitDaysAgo: number; every: number } };
  const built: Built[] = [];

  for (const f of floorUpdates) {
    await prisma.guest.update({ where: { id: f.id }, data: f.data });
    built.push({ id: f.id, p: { visits: 0, lastVisitDaysAgo: 0, every: 1, ...f.history } as Built["p"] });
  }
  await prisma.guestNote.create({
    data: { guestId: ana, authorId: ctx.ownerId, pinned: true, body: "Alergia a frutos secos: confirmar carta sin trazas." },
  });
  await prisma.guestNote.create({
    data: { guestId: luis, authorId: ctx.ownerId, pinned: true, body: "Cliente de toda la vida. Saludar por su nombre." },
  });

  // 2) Clientes con perfil.
  const profiles: Profile[] = [
    ...PROFILES,
    ...FILLER_FIRST.map((firstName, i) => ({
      firstName,
      lastName: FILLER_LAST[i],
      email: `${firstName.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")}.${FILLER_LAST[i].toLowerCase()}@example.com`,
      phone: `+3462300${String(1000 + i).slice(-4)}`,
      visits: 1 + Math.floor(rand() * 5),
      lastVisitDaysAgo: 3 + Math.floor(rand() * 220),
      every: 20 + Math.floor(rand() * 60),
      ticket: rand() < 0.6 ? 30 + Math.floor(rand() * 40) : 0,
      source: (["WIDGET", "PHONE", "GOOGLE", "WIDGET"] as const)[i % 4],
      consent: rand() < 0.5 ? { email: true } : undefined,
      noShows: rand() < 0.15 ? 1 : 0,
      cancellations: rand() < 0.3 ? 1 : 0,
    })),
  ];

  for (const p of profiles) {
    const first = p.lastVisitDaysAgo + p.every * Math.max(0, p.visits - 1);
    const g = await prisma.guest.create({
      data: {
        venueId: ctx.venueId,
        firstName: p.firstName,
        lastName: p.lastName,
        email: p.email ?? null,
        phone: p.phone ?? null,
        company: p.company ?? null,
        preferredLanguage: p.lang ?? (p.email ? "es" : null),
        birthday: p.birthdayInDays != null ? birthday(p.birthdayInDays, p.birthYear ?? 1985) : null,
        anniversary: p.anniversaryInDays != null ? birthday(p.anniversaryInDays, 2015) : null,
        isVip: p.isVip ?? false,
        preferences: p.prefs ?? undefined,
        allergies: p.allergies ?? null,
        createdAt: new Date(now - (first + 2) * DAY),
        ...(p.consent
          ? {
              marketingEmail: !!p.consent.email,
              marketingSms: !!p.consent.sms,
              marketingWhatsapp: !!p.consent.whatsapp,
              marketingConsentAt: new Date(now - first * DAY),
              marketingConsentSource: "BOOKING" as const,
              events: {
                create: {
                  type: "CONSENT_CHANGED",
                  createdAt: new Date(now - first * DAY),
                  data: {
                    marketingEmail: !!p.consent.email,
                    marketingSms: !!p.consent.sms,
                    marketingWhatsapp: !!p.consent.whatsapp,
                    source: "BOOKING",
                  },
                },
              },
            }
          : {}),
        tagAssignments: p.manualTags?.length
          ? { create: p.manualTags.map((n) => ({ tagId: tagIds.get(n)! })) }
          : undefined,
        guestNotes: p.notes?.length
          ? {
              create: p.notes.map((n) => ({
                body: n.body,
                pinned: !!n.pinned,
                authorId: ctx.ownerId,
                createdAt: new Date(now - n.daysAgo * DAY),
              })),
            }
          : undefined,
      },
    });
    built.push({ id: g.id, p });
  }
  if (profiles.find((p) => p.firstName === "John")) {
    const john = built.find((b) => b.p.firstName === "John")!;
    await prisma.guestTagAssignment.create({ data: { guestId: john.id, tagId: tagIds.get("Alérgico grave")! } });
  }

  // 3) Historial de reservas (pasadas) + próximas + emails.
  let code = 0;
  for (const { id, p } of built) {
    const guest = await prisma.guest.findUniqueOrThrow({ where: { id }, select: { email: true } });
    const rows: Prisma.ReservationCreateManyInput[] = [];
    const [minPax, maxPax] = p.pax ?? [2, 4];
    const pax = () => minPax + Math.floor(rand() * (maxPax - minPax + 1));
    const source = p.source ?? "WIDGET";
    const push = (dateTime: Date, status: string, partySize = pax()) => {
      const dinner = dateTime.getUTCHours() >= 17;
      rows.push({
        venueId: ctx.venueId,
        serviceId: dinner ? ctx.cenaId : ctx.comidaId,
        guestId: id,
        dateTime,
        partySize,
        durationMinutes: 105,
        status: status as Prisma.ReservationCreateManyInput["status"],
        source,
        confirmationCode: `CRM${String(++code).padStart(5, "0")}`,
        createdAt: new Date(dateTime.getTime() - (2 + Math.floor(rand() * 10)) * DAY),
        notes: rand() < 0.1 ? "Celebración" : null,
      });
    };
    for (let i = 0; i < p.visits; i++) {
      push(at(p.lastVisitDaysAgo + i * p.every, rand() < 0.65), rand() < 0.5 ? "COMPLETED" : "RELEASED");
    }
    for (let i = 0; i < (p.noShows ?? 0); i++) push(at(p.lastVisitDaysAgo + 7 + i * 23, true), "NO_SHOW");
    for (let i = 0; i < (p.cancellations ?? 0); i++) push(at(p.lastVisitDaysAgo + 11 + i * 31, true), "CANCELLED");
    if (p.upcomingInDays) push(at(-p.upcomingInDays, true), "CONFIRMED");
    if (!rows.length) continue;
    await prisma.reservation.createMany({ data: rows });

    if (p.ticket) {
      await prisma.guest.update({
        where: { id },
        data: { lifetimeSpendCents: Math.round(p.visits * p.ticket * 100 * (0.9 + rand() * 0.2)) },
      });
    }
    if (guest.email && source === "WIDGET") {
      const created = await prisma.reservation.findMany({
        where: { guestId: id, confirmationCode: { in: rows.map((r) => r.confirmationCode!) } },
        select: { id: true, createdAt: true, dateTime: true, status: true },
      });
      await prisma.notificationLog.createMany({
        data: created.flatMap((r) => [
          { venueId: ctx.venueId, reservationId: r.id, type: "CONFIRMATION" as const, recipient: guest.email!, status: "SENT" as const, sentAt: r.createdAt, createdAt: r.createdAt },
          ...(r.status !== "CANCELLED"
            ? [{ venueId: ctx.venueId, reservationId: r.id, type: "REMINDER_24H" as const, recipient: guest.email!, status: "SENT" as const, sentAt: new Date(r.dateTime.getTime() - DAY), createdAt: new Date(r.dateTime.getTime() - DAY) }]
            : []),
        ]),
      });
    }
  }

  // 4) Campaña enviada a quienes aceptaron email.
  const consenting = await prisma.guest.findMany({
    where: { venueId: ctx.venueId, marketingEmail: true, email: { not: null } },
    select: { id: true, email: true },
  });
  if (consenting.length) {
    const sentAt = new Date(now - 35 * DAY);
    await prisma.campaign.create({
      data: {
        venueId: ctx.venueId,
        name: "Menú de otoño",
        channels: ["EMAIL"],
        subject: "Llega el menú de otoño a La Trattoria",
        bodyTemplate: "Hola {{firstName}}, ya puedes probar nuestro menú de otoño.",
        status: "SENT",
        sentAt,
        deliveries: {
          create: consenting.map((g) => ({
            guestId: g.id,
            channel: "EMAIL" as const,
            recipient: g.email!,
            status: "SENT" as const,
            sentAt,
            createdAt: sentAt,
          })),
        },
      },
    });
  }

  // 5) Segmento de ejemplo con clientes añadidos a mano.
  await prisma.guestSegment.create({
    data: {
      venueId: ctx.venueId,
      name: "Invitados cata de vinos",
      filters: { guestIds: built.slice(5, 11).map((b) => b.id) },
    },
  });

  return { guests: built.length };
}

/**
 * Contadores y etiquetas automáticas (VIP, Habitual, En riesgo, Nuevo,
 * No-show reincidente). Llamar al final del seed, con todas las reservas creadas.
 */
export async function syncCrm(venueId: string) {
  const { syncGuests } = await import("../src/domain/crm/crm-sync-service");
  return syncGuests(venueId);
}
