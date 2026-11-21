/**
 * Plano demo de La Trattoria: Salón (10 mesas, barra con taburetes, cocina,
 * columnas) y Terraza (6 mesas, 2 guardadas para walk-in), combinaciones
 * para grupos y un servicio "en marcha" hoy (sentados, llegando, tarde, sin
 * mesa…) con horas relativas al momento del seed.
 */
import type { PrismaClient } from "../src/generated/prisma/client";

type TableSeed = {
  name: string;
  shape: "square" | "round" | "rect" | "bar";
  minCapacity: number;
  maxCapacity: number;
  posX: number;
  posY: number;
  width: number;
  height: number;
  rotation?: number;
  onlineBookable?: boolean;
};

type ElementSeed = {
  kind: "WALL" | "BAR" | "DOOR" | "COLUMN" | "PLANT" | "LABEL";
  label?: string;
  posX: number;
  posY: number;
  width: number;
  height: number;
  rotation?: number;
};

const sq = (name: string, posX: number, posY: number, extra: Partial<TableSeed> = {}): TableSeed => ({
  name, shape: "square", minCapacity: 2, maxCapacity: 4, posX, posY, width: 70, height: 70, ...extra,
});
const round = (name: string, posX: number, posY: number, extra: Partial<TableSeed> = {}): TableSeed => ({
  name, shape: "round", minCapacity: 2, maxCapacity: 4, posX, posY, width: 80, height: 80, ...extra,
});
const rect = (name: string, posX: number, posY: number, extra: Partial<TableSeed> = {}): TableSeed => ({
  name, shape: "rect", minCapacity: 4, maxCapacity: 6, posX, posY, width: 140, height: 70, ...extra,
});
const stool = (name: string, posX: number, posY: number): TableSeed => ({
  name, shape: "bar", minCapacity: 1, maxCapacity: 1, posX, posY, width: 36, height: 36,
});

const SALON = {
  name: "Salón",
  layoutWidth: 900,
  layoutHeight: 620,
  tables: [
    sq("S1", 300, 220),
    sq("S2", 420, 220),
    round("S3", 295, 360),
    round("S4", 415, 360),
    rect("S5", 600, 200),
    rect("S6", 600, 330),
    sq("S7", 60, 230),
    sq("S8", 60, 360),
    round("S9", 300, 490, { minCapacity: 4, maxCapacity: 6, width: 96, height: 96 }),
    rect("S10", 580, 480, { minCapacity: 6, maxCapacity: 8, width: 170, height: 80 }),
    stool("B1", 330, 105),
    stool("B2", 400, 105),
  ] satisfies TableSeed[],
  elements: [
    { kind: "LABEL", label: "Cocina", posX: 40, posY: 50, width: 140, height: 32 },
    { kind: "WALL", posX: 0, posY: 150, width: 230, height: 12 },
    { kind: "WALL", posX: 230, posY: 0, width: 12, height: 162 },
    { kind: "BAR", label: "Barra", posX: 300, posY: 30, width: 340, height: 56 },
    { kind: "COLUMN", posX: 540, posY: 290, width: 28, height: 28 },
    { kind: "COLUMN", posX: 540, posY: 440, width: 28, height: 28 },
    { kind: "PLANT", posX: 840, posY: 30, width: 40, height: 40 },
    { kind: "PLANT", posX: 30, posY: 560, width: 40, height: 40 },
    { kind: "DOOR", label: "Entrada", posX: 800, posY: 604, width: 90, height: 14 },
    { kind: "DOOR", label: "Terraza", posX: 886, posY: 250, width: 14, height: 90 },
  ] satisfies ElementSeed[],
  combinations: [
    { name: "S5+S6", tables: ["S5", "S6"], minCapacity: 7, maxCapacity: 11 },
    { name: "S1+S2", tables: ["S1", "S2"], minCapacity: 5, maxCapacity: 7 },
  ],
};

const TERRAZA = {
  name: "Terraza",
  layoutWidth: 800,
  layoutHeight: 480,
  tables: [
    sq("T1", 80, 90),
    sq("T2", 200, 90),
    sq("T3", 320, 90),
    sq("T4", 440, 90),
    round("T5", 120, 270, { onlineBookable: false }),
    round("T6", 280, 270, { onlineBookable: false }),
  ] satisfies TableSeed[],
  elements: [
    { kind: "WALL", posX: 0, posY: 0, width: 800, height: 12 },
    { kind: "DOOR", label: "Salón", posX: 640, posY: 0, width: 90, height: 14 },
    { kind: "PLANT", posX: 20, posY: 420, width: 40, height: 40 },
    { kind: "PLANT", posX: 200, posY: 420, width: 40, height: 40 },
    { kind: "PLANT", posX: 380, posY: 420, width: 40, height: 40 },
    { kind: "PLANT", posX: 560, posY: 420, width: 40, height: 40 },
    { kind: "LABEL", label: "Calle", posX: 620, posY: 420, width: 140, height: 32 },
    { kind: "COLUMN", posX: 600, posY: 200, width: 28, height: 28 },
  ] satisfies ElementSeed[],
  combinations: [{ name: "T1+T2", tables: ["T1", "T2"], minCapacity: 5, maxCapacity: 7 }],
};

export async function seedFloorPlan(
  prisma: PrismaClient,
  params: {
    venueId: string;
    serviceFor: (date: Date) => string;
    guestIds: string[];
  },
) {
  const tableIds = new Map<string, string>();
  const zones = [];
  for (const [sortOrder, z] of [SALON, TERRAZA].entries()) {
    const zone = await prisma.zone.create({
      data: {
        venueId: params.venueId,
        name: z.name,
        sortOrder,
        layoutWidth: z.layoutWidth,
        layoutHeight: z.layoutHeight,
        elements: { create: z.elements.map((e) => ({ ...e, rotation: 0 })) },
      },
    });
    for (const t of z.tables) {
      const created = await prisma.table.create({
        data: { zoneId: zone.id, rotation: 0, onlineBookable: true, ...t },
      });
      tableIds.set(t.name, created.id);
    }
    await prisma.tableCombination.createMany({
      data: z.combinations.map((c) => ({
        zoneId: zone.id,
        name: c.name,
        minCapacity: c.minCapacity,
        maxCapacity: c.maxCapacity,
        tableIds: c.tables.map((n) => tableIds.get(n)!),
      })),
    });
    zones.push(zone);
  }

  // Servicio de hoy en marcha, relativo a "ahora" (redondeado a 5 min).
  const now = new Date();
  now.setSeconds(0, 0);
  now.setMinutes(now.getMinutes() - (now.getMinutes() % 5));
  const at = (min: number) => new Date(now.getTime() + min * 60_000);

  const extraGuests = await Promise.all(
    [
      { firstName: "Jordi", lastName: "Puig", phone: "+34600000011" },
      { firstName: "Lucía", lastName: "Romero", phone: "+34600000012", allergies: "Celíaca" },
      { firstName: "Pablo", lastName: "Navarro", phone: "+34600000013" },
      { firstName: "Empresa", lastName: "Acme (cena de equipo)", phone: "+34600000014" },
      { firstName: "Sin reserva" },
    ].map((g) => prisma.guest.create({ data: { venueId: params.venueId, ...g } })),
  );
  const g = [...params.guestIds, ...extraGuests.map((x) => x.id)];

  type Live = {
    guest: string;
    start: number;
    party: number;
    status: "CONFIRMED" | "ARRIVED" | "SEATED" | "GROUP_REQUESTED";
    tables: string[];
    seatedAgo?: number;
    duration?: number;
    source?: "WIDGET" | "PHONE" | "WALK_IN";
    notes?: string;
    allergies?: string;
  };
  const live: Live[] = [
    { guest: g[0], start: -55, party: 5, status: "SEATED", tables: ["S5"], seatedAgo: 50, duration: 120, notes: "Cumpleaños: sacar tarta con vela al postre" },
    { guest: g[1], start: -100, party: 2, status: "SEATED", tables: ["S1"], seatedAgo: 98, duration: 90 },
    { guest: g[9], start: -20, party: 3, status: "SEATED", tables: ["T1"], seatedAgo: 20, source: "WALK_IN" },
    { guest: g[2], start: -5, party: 4, status: "ARRIVED", tables: ["S7"] },
    { guest: g[5], start: -25, party: 2, status: "CONFIRMED", tables: ["S2"], source: "PHONE" },
    { guest: g[3], start: 20, party: 2, status: "CONFIRMED", tables: ["S3"] },
    { guest: g[4], start: 45, party: 4, status: "CONFIRMED", tables: ["S8"], source: "PHONE" },
    { guest: g[6], start: 30, party: 2, status: "CONFIRMED", tables: [], allergies: "Celíaca" },
    { guest: g[7], start: 60, party: 6, status: "CONFIRMED", tables: [] },
    { guest: g[8], start: 120, party: 9, status: "GROUP_REQUESTED", tables: [], notes: "Menú cerrado, factura a empresa" },
  ];

  for (const r of live) {
    const dateTime = at(r.start);
    const history: Array<{ fromStatus: null | "CONFIRMED" | "ARRIVED"; toStatus: Live["status"]; note: string; createdAt: Date }> = [
      { fromStatus: null, toStatus: r.status === "SEATED" && r.source === "WALK_IN" ? "SEATED" : r.status === "GROUP_REQUESTED" ? "GROUP_REQUESTED" : "CONFIRMED", note: "Seed", createdAt: at(r.start - 24 * 60) },
    ];
    if (r.status === "SEATED" && r.source !== "WALK_IN") {
      history.push({ fromStatus: "CONFIRMED", toStatus: "SEATED", note: "Seed", createdAt: at(-(r.seatedAgo ?? 0)) });
    } else if (r.status === "SEATED") {
      history[0].createdAt = at(-(r.seatedAgo ?? 0));
    }
    if (r.status === "ARRIVED") {
      history.push({ fromStatus: "CONFIRMED", toStatus: "ARRIVED", note: "Seed", createdAt: at(-2) });
    }
    await prisma.reservation.create({
      data: {
        venueId: params.venueId,
        serviceId: params.serviceFor(dateTime),
        guestId: r.guest,
        dateTime,
        partySize: r.party,
        durationMinutes: r.duration ?? (r.party >= 5 ? 120 : 90),
        status: r.status,
        source: r.source ?? "WIDGET",
        notes: r.notes,
        allergies: r.allergies,
        statusHistory: { create: history },
        tables: r.tables.length
          ? { create: r.tables.map((name) => ({ tableId: tableIds.get(name)! })) }
          : undefined,
      },
    });
    if (r.status === "SEATED") {
      await prisma.table.updateMany({
        where: { id: { in: r.tables.map((n) => tableIds.get(n)!) } },
        data: { status: "OCCUPIED" },
      });
    }
  }

  return { zones, tables: tableIds.size };
}
