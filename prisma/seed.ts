import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { addDays, setHours, setMinutes } from "date-fns";
import {
  EUROPE_GUIDE_VENUES,
  type GuideVenueSeed,
} from "./data/europe-guides-venues";
import { coordsForCity } from "./data/city-coordinates";
import { seedFloorPlan } from "./seed-floor-plan";
import { seedCrm, syncCrm } from "./seed-crm";
import { seedAnalytics } from "./seed-analytics";
import type {
  AverageTicketRange,
  DressCode,
} from "../src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

const CUISINE_LABEL_MAP: Record<string, string> = {
  Creativa: "CREATIVE",
  Italiana: "ITALIAN",
  Japonesa: "JAPANESE",
  Española: "SPANISH",
  Francesa: "FRENCH",
  Mediterránea: "MEDITERRANEAN",
  Fusión: "FUSION",
  Asador: "GRILL",
  Marisquería: "SEAFOOD",
};

function toCuisineTypes(label: string): string[] {
  return [CUISINE_LABEL_MAP[label] ?? label.toUpperCase().replace(/\s+/g, "_")];
}

function toTicketRange(n: number): AverageTicketRange {
  const ranges: AverageTicketRange[] = [
    "LT_15",
    "RANGE_15_30",
    "RANGE_30_50",
    "GT_50",
  ];
  return ranges[n - 1] ?? "RANGE_15_30";
}

type EnrichedVenueProfile = {
  establishmentTypes: string[];
  idealFor: string[];
  venueFeatures: string[];
  preferenceTags: string[];
  dressCode: DressCode | null;
  signatureDishes: string[];
  neighborhood: string | null;
  hasDailyMenu: boolean;
  dailyMenuDescription: string | null;
  instagramUrl: string | null;
  tripAdvisorUrl: string | null;
  theForkUrl: string | null;
  tiktokUrl: string | null;
};

function enrichGuideVenue(seed: GuideVenueSeed): EnrichedVenueProfile {
  const isTopTier =
    (seed.michelinStars ?? 0) >= 2 ||
    seed.awardBadges.includes("FIFTY_BEST") ||
    seed.averageTicketRange >= 4;
  const isPremium =
    seed.averageTicketRange >= 3 || (seed.michelinStars ?? 0) >= 1;

  const preferenceTags = seed.preferenceTags ?? [
    "card_payment",
    ...(seed.averageTicketRange <= 2 ? (["cash"] as const) : []),
    ...(isPremium ? (["allergy_adaptable"] as const) : []),
    "air_conditioning",
  ];

  return {
    establishmentTypes: seed.establishmentTypes ?? ["RESTAURANT"],
    idealFor:
      seed.idealFor ??
      (isTopTier
        ? ["CELEBRATIONS", "ROMANTIC", "BUSINESS"]
        : isPremium
          ? ["ROMANTIC", "GROUPS"]
          : ["FAMILIES", "GROUPS"]),
    venueFeatures:
      seed.venueFeatures ??
      (isTopTier
        ? ["PRIVATE_ROOM", "OPEN_KITCHEN"]
        : isPremium
          ? ["OPEN_KITCHEN"]
          : []),
    preferenceTags: [...preferenceTags],
    dressCode:
      (seed.dressCode as DressCode | undefined) ??
      (isTopTier ? "ELEGANT" : isPremium ? "SMART_CASUAL" : "CASUAL"),
    signatureDishes: seed.signatureDishes ?? [],
    neighborhood: seed.neighborhood ?? null,
    hasDailyMenu: seed.hasDailyMenu ?? false,
    dailyMenuDescription: seed.dailyMenuDescription ?? null,
    instagramUrl: seed.instagramUrl ?? null,
    tripAdvisorUrl: seed.tripAdvisorUrl ?? null,
    theForkUrl: seed.theForkUrl ?? null,
    tiktokUrl: seed.tiktokUrl ?? null,
  };
}

async function main() {
  await prisma.posSyncLog.deleteMany();
  await prisma.posIntegration.deleteMany();
  await prisma.campaignDelivery.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.promoRedemption.deleteMany();
  await prisma.promoCode.deleteMany();
  await prisma.guestNote.deleteMany();
  await prisma.guestSegment.deleteMany();
  await prisma.paymentEvent.deleteMany();
  await prisma.review.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.notificationLog.deleteMany();
  await prisma.reservationStatusHistory.deleteMany();
  await prisma.reservationTable.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.waitlistEntry.deleteMany();
  await prisma.availabilityBlock.deleteMany();
  await prisma.closureException.deleteMany();
  await prisma.serviceSchedule.deleteMany();
  await prisma.service.deleteMany();
  await prisma.table.deleteMany();
  await prisma.zone.deleteMany();
  await prisma.guest.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("demo1234", 10);

  const org = await prisma.organization.create({
    data: { name: "Grupo Demo" },
  });

  const demoVenue = await prisma.venue.create({
    data: {
      organizationId: org.id,
      slug: "la-trattoria-demo",
      name: "La Trattoria Demo",
      address: "Calle Mayor 12, Madrid",
      phone: "+34 600 000 000",
      timezone: "Europe/Madrid",
      totalCapacity: 40,
      maxPartySize: 10,
      bufferMinutes: 15,
      slotIntervalMinutes: 15,
      primaryColor: "#b45309",
      city: "Madrid",
      cuisineTypes: ["ITALIAN"],
      averageTicketRange: "RANGE_15_30",
      isListedOnMarketplace: true,
      description: "Auténtica cocina italiana en el centro de Madrid.",
      coverImageUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800",
      depositAmountCents: 1000,
      capacityMode: "tables",
      marketplaceCommissionBps: 300,
      averageRating: 4.5,
      reviewCount: 2,
      establishmentTypes: ["RESTAURANT"],
      signatureDishes: ["Carbonara", "Risotto ai funghi", "Tiramisú"],
      idealFor: ["FAMILIES", "ROMANTIC", "GROUPS"],
      venueFeatures: ["INDOOR_TERRACE", "OPEN_KITCHEN"],
      neighborhood: "Centro",
      hasDailyMenu: true,
      dailyMenuDescription: "Menú del día 14,90€ de lunes a viernes",
      preferenceTags: [
        "vegetarian",
        "gluten_free",
        "card_payment",
        "kids_welcome",
        "air_conditioning",
      ],
      dressCode: "CASUAL",
      instagramUrl: "https://instagram.com/latrattoriademo",
      theForkUrl: "https://www.thefork.es/restaurant/la-trattoria-demo",
      agentChatEnabled: true,
      ...coordsForCity("Madrid", 0)!,
    },
  });

  const sushiBar = await prisma.venue.create({
    data: {
      organizationId: org.id,
      slug: "sushi-zen-madrid",
      name: "Sushi Zen",
      address: "Gran Vía 45, Madrid",
      timezone: "Europe/Madrid",
      totalCapacity: 30,
      maxPartySize: 8,
      bufferMinutes: 15,
      slotIntervalMinutes: 15,
      primaryColor: "#1e3a5f",
      city: "Madrid",
      cuisineTypes: ["JAPANESE"],
      averageTicketRange: "RANGE_30_50",
      isListedOnMarketplace: true,
      description: "Sushi y omakase en un ambiente minimalista.",
      coverImageUrl: "https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=800",
      depositAmountCents: 0,
      marketplaceCommissionBps: 300,
      averageRating: 4.8,
      reviewCount: 1,
      ...coordsForCity("Madrid", 1)!,
    },
  });

  const tapas = await prisma.venue.create({
    data: {
      organizationId: org.id,
      slug: "taberna-del-sur",
      name: "Taberna del Sur",
      address: "Calle Sierpes 8, Sevilla",
      timezone: "Europe/Madrid",
      totalCapacity: 50,
      maxPartySize: 12,
      bufferMinutes: 10,
      slotIntervalMinutes: 15,
      primaryColor: "#92400e",
      city: "Sevilla",
      cuisineTypes: ["SPANISH"],
      averageTicketRange: "LT_15",
      isListedOnMarketplace: true,
      description: "Tapas tradicionales y vinos andaluces.",
      depositAmountCents: 500,
      marketplaceCommissionBps: 250,
      averageRating: 4.2,
      reviewCount: 0,
      ...coordsForCity("Sevilla", 0)!,
    },
  });

  const owner = await prisma.user.create({
    data: {
      email: "owner@demo.com",
      emailVerified: new Date(),
      name: "Dueño Demo",
      passwordHash,
      accountType: "STAFF",
      memberships: {
        create: {
          venueId: demoVenue.id,
          role: "OWNER",
        },
      },
    },
  });

  await prisma.user.create({
    data: {
      email: "host@demo.com",
      emailVerified: new Date(),
      name: "Sala Demo",
      passwordHash,
      accountType: "STAFF",
      memberships: { create: { venueId: demoVenue.id, role: "HOST" } },
    },
  });

  const diner = await prisma.user.create({
    data: {
      email: "diner@demo.com",
      emailVerified: new Date(),
      name: "Comensal Demo",
      passwordHash,
      accountType: "DINER",
      loyaltyPoints: 100,
    },
  });

  async function setupVenueServices(venueId: string) {
    const cena = await prisma.service.create({
      data: {
        venueId,
        name: "Cena",
        sortOrder: 0,
        durationMinutes: 120,
        schedules: {
          create: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
            dayOfWeek: day,
            openTime: "20:00",
            closeTime: "23:30",
          })),
        },
      },
    });

    await prisma.zone.create({
      data: {
        venueId,
        name: "Salón",
        tables: {
          create: [
            { name: "Mesa 1", minCapacity: 2, maxCapacity: 4 },
            { name: "Mesa 2", minCapacity: 2, maxCapacity: 4 },
          ],
        },
      },
    });

    return cena;
  }

  const comida = await prisma.service.create({
    data: {
      venueId: demoVenue.id,
      name: "Comida",
      sortOrder: 0,
      durationMinutes: 90,
      schedules: {
        create: [1, 2, 3, 4, 5, 6].map((day) => ({
          dayOfWeek: day,
          openTime: "13:00",
          closeTime: "16:00",
        })),
      },
    },
  });

  const cena = await prisma.service.create({
    data: {
      venueId: demoVenue.id,
      name: "Cena",
      sortOrder: 1,
      durationMinutes: 120,
      schedules: {
        create: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
          dayOfWeek: day,
          openTime: "20:00",
          closeTime: "23:30",
        })),
      },
    },
  });

  await setupVenueServices(sushiBar.id);
  await setupVenueServices(tapas.id);

  for (let i = 0; i < EUROPE_GUIDE_VENUES.length; i++) {
    const guideVenue = EUROPE_GUIDE_VENUES[i];
    const profile = enrichGuideVenue(guideVenue);
    const coords = coordsForCity(guideVenue.city, i);
    const created = await prisma.venue.create({
      data: {
        organizationId: org.id,
        slug: guideVenue.slug,
        name: guideVenue.name,
        address: guideVenue.address,
        timezone: guideVenue.timezone,
        totalCapacity: 24,
        maxPartySize: 8,
        bufferMinutes: 15,
        slotIntervalMinutes: 15,
        primaryColor: "#1a1a2e",
        city: guideVenue.city,
        cuisineTypes: toCuisineTypes(guideVenue.cuisineTypes),
        averageTicketRange: toTicketRange(guideVenue.averageTicketRange),
        isListedOnMarketplace: true,
        description: guideVenue.description,
        coverImageUrl: guideVenue.coverImageUrl,
        depositAmountCents: guideVenue.depositAmountCents,
        marketplaceCommissionBps: 300,
        awardBadges: guideVenue.awardBadges,
        michelinStars: guideVenue.michelinStars,
        fiftyBestRank: guideVenue.fiftyBestRank,
        averageRating: guideVenue.averageRating,
        reviewCount: guideVenue.reviewCount,
        ...(coords ?? {}),
        ...profile,
      },
    });
    await setupVenueServices(created.id);
  }

  const guests = await Promise.all(
    [
      {
        firstName: "Ana",
        lastName: "García",
        email: "ana@example.com",
        phone: "+34600000001",
        marketingEmail: true,
        marketingSms: true,
        visitCount: 3,
      },
      {
        firstName: "Luis",
        lastName: "Martín",
        email: "luis@example.com",
        phone: "+34600000002",
        marketingEmail: true,
        visitCount: 2,
      },
      {
        firstName: "Elena",
        lastName: "Ruiz",
        email: "elena@example.com",
        phone: "+34600000003",
        marketingEmail: true,
        marketingWhatsapp: true,
        visitCount: 1,
      },
      {
        firstName: "Carlos",
        lastName: "López",
        email: "carlos@example.com",
        visitCount: 1,
      },
      {
        firstName: "Marta",
        lastName: "Sanz",
        email: "marta@example.com",
        visitCount: 1,
      },
    ].map((g) =>
      prisma.guest.create({
        data: { venueId: demoVenue.id, ...g },
      }),
    ),
  );

  const floor = await seedFloorPlan(prisma, {
    venueId: demoVenue.id,
    // Comida hasta las 17:00 (hora de Madrid); después, cena.
    serviceFor: (date) =>
      Number(
        new Intl.DateTimeFormat("es-ES", { hour: "2-digit", hour12: false, timeZone: "Europe/Madrid" }).format(date),
      ) < 17
        ? comida.id
        : cena.id,
    guestIds: guests.map((g) => g.id),
  });

  // CRM: historial, preferencias, duplicados y etiquetas automáticas (la etiqueta
  // VIP ahora es automática; ver prisma/seed-crm.ts).
  const crm = await seedCrm(prisma, {
    venueId: demoVenue.id,
    ownerId: owner.id,
    comidaId: comida.id,
    cenaId: cena.id,
    floorGuestIds: guests.map((g) => g.id),
  });

  await prisma.guestSegment.create({
    data: {
      venueId: demoVenue.id,
      name: "VIP",
      filters: { tags: ["VIP"], hasEmail: true },
    },
  });

  const validFrom = new Date();
  validFrom.setMonth(validFrom.getMonth() - 1);
  const validTo = new Date();
  validTo.setMonth(validTo.getMonth() + 6);

  await prisma.promoCode.create({
    data: {
      venueId: demoVenue.id,
      code: "DEMO10",
      type: "PERCENT",
      valuePercent: 10,
      validFrom,
      validTo,
      maxUses: 100,
      isActive: true,
    },
  });

  const dinerGuest = await prisma.guest.create({
    data: {
      venueId: demoVenue.id,
      firstName: "Comensal",
      lastName: "Demo",
      email: diner.email,
      visitCount: 2,
    },
  });

  const tomorrow = addDays(new Date(), 1);
  const reservationTimes = [
    setMinutes(setHours(tomorrow, 20), 0),
    setMinutes(setHours(tomorrow, 20), 30),
    setMinutes(setHours(tomorrow, 21), 0),
    setMinutes(setHours(tomorrow, 21), 30),
    setMinutes(setHours(tomorrow, 22), 0),
  ];

  const statuses = ["CONFIRMED", "CONFIRMED", "PENDING", "SEATED", "CONFIRMED"] as const;

  for (let i = 0; i < guests.length; i++) {
    await prisma.reservation.create({
      data: {
        venueId: demoVenue.id,
        serviceId: cena.id,
        guestId: guests[i].id,
        dateTime: reservationTimes[i],
        partySize: 2 + (i % 3),
        durationMinutes: 120,
        status: statuses[i],
        source: i % 2 === 0 ? "WIDGET" : "PHONE",
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: statuses[i],
            note: "Seed",
          },
        },
      },
    });
  }

  const completedMarketplace = await prisma.reservation.create({
    data: {
      venueId: demoVenue.id,
      serviceId: cena.id,
      guestId: dinerGuest.id,
      dinerUserId: diner.id,
      dateTime: addDays(new Date(), -3),
      partySize: 2,
      durationMinutes: 120,
      status: "COMPLETED",
      source: "MARKETPLACE",
      depositAmountCents: 1000,
      depositStatus: "PAID",
      commissionAmountCents: 30,
      loyaltyPointsAwarded: true,
      statusHistory: {
        create: {
          fromStatus: null,
          toStatus: "COMPLETED",
          note: "Seed marketplace",
        },
      },
    },
  });

  const sushiGuest = await prisma.guest.create({
    data: {
      venueId: sushiBar.id,
      firstName: "Comensal",
      lastName: "Demo",
      email: diner.email,
    },
  });

  const sushiCena = await prisma.service.findFirst({
    where: { venueId: sushiBar.id },
  });

  const completedSushi = await prisma.reservation.create({
    data: {
      venueId: sushiBar.id,
      serviceId: sushiCena!.id,
      guestId: sushiGuest.id,
      dinerUserId: diner.id,
      dateTime: addDays(new Date(), -7),
      partySize: 2,
      durationMinutes: 120,
      status: "COMPLETED",
      source: "MARKETPLACE",
      commissionAmountCents: 0,
      loyaltyPointsAwarded: true,
      statusHistory: {
        create: { fromStatus: null, toStatus: "COMPLETED", note: "Seed" },
      },
    },
  });

  await prisma.favorite.create({
    data: { userId: diner.id, venueId: sushiBar.id },
  });

  await prisma.review.createMany({
    data: [
      {
        venueId: demoVenue.id,
        reservationId: completedMarketplace.id,
        userId: diner.id,
        rating: 5,
        comment: "Excelente pasta y servicio impecable.",
      },
      {
        venueId: sushiBar.id,
        reservationId: completedSushi.id,
        userId: diner.id,
        rating: 5,
        comment: "El mejor sushi de Madrid.",
      },
    ],
  });

  // Histórico de 90 días para la analítica (antes de recalcular el CRM).
  const analytics = await seedAnalytics(prisma, {
    venueId: demoVenue.id,
    comidaId: comida.id,
    cenaId: cena.id,
    timezone: demoVenue.timezone,
  });

  const crmSync = await syncCrm(demoVenue.id);

  console.log("Seed completado:");
  console.log(`  Staff: owner@demo.com / demo1234`);
  console.log(`  Comensal: diner@demo.com / demo1234`);
  console.log(`  Local: ${demoVenue.slug}`);
  console.log(`  Marketplace: /explore (${EUROPE_GUIDE_VENUES.length + 3} locales)`);
  console.log(`  Guías: Macarfi, Michelin, 50 Best — /venues/${demoVenue.slug}`);
  console.log(`  Widget: /book/${demoVenue.slug}`);
  console.log(`  Owner ID: ${owner.id}`);
  console.log(`  Diner ID: ${diner.id}`);
  console.log(`  Comida service: ${comida.id}`);
  console.log(`  Plano: ${floor.zones.map((z) => z.name).join(" + ")} (${floor.tables} mesas)`);
  console.log(`  Sala (rol HOST): host@demo.com / demo1234`);
  console.log(`  Analítica: ${analytics.reservations} reservas de histórico (90 días + 14 próximos), ${analytics.newGuests} clientes @demo.invalid`);
  console.log(`  CRM: ${crm.guests} clientes con historial, ${crmSync.tagsAdded} etiquetas automáticas`);

  await prisma.reward.createMany({
    data: [
      {
        name: "5€ de descuento",
        description: "Descuento en tu próxima reserva marketplace",
        pointsCost: 200,
        type: "DISCOUNT",
        valueCents: 500,
        sortOrder: 1,
      },
      {
        name: "10€ de descuento",
        description: "Descuento premium en reservas",
        pointsCost: 400,
        type: "DISCOUNT",
        valueCents: 1000,
        sortOrder: 2,
      },
      {
        name: "Prioridad en lista de espera",
        description: "Tu solicitud se revisa antes",
        pointsCost: 150,
        type: "PERK",
        sortOrder: 3,
      },
    ],
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
