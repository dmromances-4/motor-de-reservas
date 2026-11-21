/**
 * Plano de sala: lectura/guardado del editor y foto "en vivo" del servicio.
 * La comprobación de solapes al asignar mesas o sentar walk-ins vive en
 * `reservations/service.ts` (anti-overbooking); aquí solo se lee y se pinta.
 */
import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import {
  extendSeatedOvertime,
  getDayBounds,
  minutesUntilNextReservation,
} from "@/domain/availability/engine";
import {
  ACTIVE_RESERVATION_STATUSES,
  effectiveStatus,
} from "@/domain/reservations/status";
import {
  floorLayoutSchema,
  isTempId,
  normalizeShape,
  planLayoutSave,
  validateLayout,
  type ElementKind,
  type FloorLayout,
  type LayoutCombination,
  type LayoutElement,
  type LayoutTable,
} from "./layout";
import {
  computeTableLiveState,
  pickServiceForInstant,
  summarizeFloor,
  type FloorStats,
  type LiveTableState,
} from "./live-state";

/** Error de negocio del plano con mensaje listo para mostrar. */
export class FloorPlanError extends Error {
  constructor(
    public code: string,
    public userMessage: string,
  ) {
    super(code);
  }
}

const naturalSort = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

// ── Editor ──────────────────────────────────────────────────────────────────

export async function getFloorLayout(venueId: string): Promise<FloorLayout> {
  const zones = await prisma.zone.findMany({
    where: { venueId },
    include: { tables: true, elements: true, combinations: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return {
    zones: zones.map((zone) => ({
      id: zone.id,
      name: zone.name,
      layoutWidth: zone.layoutWidth,
      layoutHeight: zone.layoutHeight,
      backgroundUrl: zone.backgroundUrl,
      tables: zone.tables
        .map(
          (t): LayoutTable => ({
            id: t.id,
            name: t.name,
            shape: normalizeShape(t.shape),
            minCapacity: t.minCapacity,
            maxCapacity: t.maxCapacity,
            posX: t.posX,
            posY: t.posY,
            width: t.width,
            height: t.height,
            rotation: t.rotation,
            onlineBookable: t.onlineBookable,
          }),
        )
        .sort((a, b) => naturalSort.compare(a.name, b.name)),
      elements: zone.elements.map(
        (e): LayoutElement => ({
          id: e.id,
          kind: e.kind as ElementKind,
          label: e.label,
          posX: e.posX,
          posY: e.posY,
          width: e.width,
          height: e.height,
          rotation: e.rotation,
        }),
      ),
      combinations: zone.combinations.map(
        (c): LayoutCombination => ({
          id: c.id,
          name: c.name,
          minCapacity: c.minCapacity,
          maxCapacity: c.maxCapacity,
          tableIds: c.tableIds,
        }),
      ),
    })),
  };
}

/**
 * Guarda el plano completo (todas las zonas) de una vez. Lo nuevo (ids
 * temporales) se crea, lo existente se actualiza y lo que falta se borra.
 * No se borran mesas con reservas pendientes: hay que reasignarlas antes.
 */
export async function saveFloorLayout(
  venueId: string,
  input: unknown,
  now = new Date(),
): Promise<FloorLayout> {
  const parsed = floorLayoutSchema.safeParse(input);
  if (!parsed.success) {
    throw new FloorPlanError(
      "INVALID_LAYOUT",
      parsed.error.issues[0]?.message ?? "El plano no es válido",
    );
  }
  const layout = parsed.data as FloorLayout;
  const issues = validateLayout(layout);
  if (issues.length > 0) throw new FloorPlanError("INVALID_LAYOUT", issues[0].message);

  const existing = await prisma.zone.findMany({
    where: { venueId },
    select: { id: true, tables: { select: { id: true, name: true } } },
  });
  const existingTables = existing.flatMap((z) => z.tables);
  const plan = planLayoutSave(
    { zoneIds: existing.map((z) => z.id), tableIds: existingTables.map((t) => t.id) },
    layout,
  );
  if (plan.unknownZoneIds.length || plan.unknownTableIds.length) {
    throw new FloorPlanError(
      "STALE_LAYOUT",
      "El plano ha cambiado en otro dispositivo. Recarga la página para ver la última versión.",
    );
  }

  if (plan.tablesToDelete.length) {
    const pending = await prisma.reservation.findMany({
      where: {
        venueId,
        status: { in: [...ACTIVE_RESERVATION_STATUSES] },
        dateTime: { gte: new Date(now.getTime() - 24 * 60 * 60_000) },
        tables: { some: { tableId: { in: plan.tablesToDelete } } },
      },
      select: { tables: { select: { tableId: true } } },
      take: 20,
    });
    const blocked = new Set(
      pending.flatMap((r) => r.tables.map((t) => t.tableId)).filter((id) =>
        plan.tablesToDelete.includes(id),
      ),
    );
    if (blocked.size) {
      const names = existingTables
        .filter((t) => blocked.has(t.id))
        .map((t) => t.name)
        .sort(naturalSort.compare);
      throw new FloorPlanError(
        "TABLES_WITH_RESERVATIONS",
        `${names.length === 1 ? "La mesa" : "Las mesas"} ${names.join(", ")} ${
          names.length === 1 ? "tiene" : "tienen"
        } reservas pendientes. Reasígnalas en el modo En vivo antes de borrar${
          names.length === 1 ? "la" : "las"
        }.`,
      );
    }
  }

  await prisma.$transaction(
    async (tx) => {
      if (plan.tablesToDelete.length) {
        // Solo quedan vínculos con reservas ya terminadas o canceladas.
        await tx.reservationTable.deleteMany({ where: { tableId: { in: plan.tablesToDelete } } });
        await tx.table.deleteMany({
          where: { id: { in: plan.tablesToDelete }, zone: { venueId } },
        });
      }
      if (plan.zonesToDelete.length) {
        await tx.zone.deleteMany({ where: { id: { in: plan.zonesToDelete }, venueId } });
      }

      const tableIdMap = new Map<string, string>();
      const zoneIds: string[] = [];
      for (const [index, zone] of layout.zones.entries()) {
        const zoneData = {
          name: zone.name.trim(),
          sortOrder: index,
          layoutWidth: zone.layoutWidth,
          layoutHeight: zone.layoutHeight,
          backgroundUrl: zone.backgroundUrl?.trim() || null,
        };
        const zoneId = isTempId(zone.id)
          ? (await tx.zone.create({ data: { venueId, ...zoneData }, select: { id: true } })).id
          : (
              await tx.zone.update({
                where: { id: zone.id, venueId },
                data: zoneData,
                select: { id: true },
              })
            ).id;
        zoneIds.push(zoneId);

        for (const table of zone.tables) {
          const data = {
            zoneId,
            name: table.name.trim(),
            shape: table.shape,
            minCapacity: table.minCapacity,
            maxCapacity: table.maxCapacity,
            posX: Math.round(table.posX),
            posY: Math.round(table.posY),
            width: Math.round(table.width),
            height: Math.round(table.height),
            rotation: table.rotation,
            onlineBookable: table.onlineBookable,
          };
          if (isTempId(table.id)) {
            const created = await tx.table.create({ data, select: { id: true } });
            tableIdMap.set(table.id, created.id);
          } else {
            await tx.table.update({ where: { id: table.id }, data });
            tableIdMap.set(table.id, table.id);
          }
        }
      }

      await tx.floorElement.deleteMany({ where: { zone: { venueId } } });
      await tx.tableCombination.deleteMany({ where: { zone: { venueId } } });

      const elements = layout.zones.flatMap((zone, i) =>
        zone.elements.map((e) => ({
          zoneId: zoneIds[i],
          kind: e.kind,
          label: e.label?.trim() || null,
          posX: Math.round(e.posX),
          posY: Math.round(e.posY),
          width: Math.round(e.width),
          height: Math.round(e.height),
          rotation: e.rotation,
        })),
      );
      if (elements.length) await tx.floorElement.createMany({ data: elements });

      const combinations = layout.zones.flatMap((zone, i) =>
        zone.combinations
          .map((c) => ({
            zoneId: zoneIds[i],
            name: c.name.trim(),
            minCapacity: c.minCapacity,
            maxCapacity: c.maxCapacity,
            tableIds: c.tableIds
              .map((id) => tableIdMap.get(id))
              .filter((id): id is string => Boolean(id)),
          }))
          .filter((c) => c.tableIds.length >= 2),
      );
      if (combinations.length) await tx.tableCombination.createMany({ data: combinations });
    },
    { timeout: 30_000 },
  );

  return getFloorLayout(venueId);
}

// ── En vivo ─────────────────────────────────────────────────────────────────

export type LiveReservation = {
  id: string;
  guestName: string;
  phone: string | null;
  partySize: number;
  dateTime: string;
  timeLabel: string;
  endLabel: string;
  durationMinutes: number;
  status: string;
  displayStatus: string;
  serviceId: string;
  serviceName: string;
  source: string;
  notes: string | null;
  allergies: string | null;
  occasion: string | null;
  tableIds: string[];
  tableNames: string[];
  seatedAt: string | null;
};

export type LiveTable = LayoutTable & {
  zoneId: string;
  blocked: boolean;
  state: LiveTableState;
  currentId: string | null;
  nextId: string | null;
  seatedMinutes: number | null;
  overtime: boolean;
  upcomingCount: number;
  /** Mesa libre: minutos hasta la siguiente reserva (null = libre el resto del día). */
  freeMinutes: number | null;
};

export type LiveZone = {
  id: string;
  name: string;
  layoutWidth: number;
  layoutHeight: number;
  backgroundUrl: string | null;
  tables: LiveTable[];
  elements: LayoutElement[];
  combinations: LayoutCombination[];
  stats: FloorStats;
};

export type LiveFloor = {
  generatedAt: string;
  date: string;
  nowLabel: string;
  timezone: string;
  capacityMode: string;
  services: Array<{ id: string; name: string }>;
  /** Turno filtrado (null = todo el día). */
  serviceId: string | null;
  zones: LiveZone[];
  reservations: LiveReservation[];
  stats: FloorStats;
};

/**
 * Foto del plano para el servicio: estado de cada mesa, reserva actual y
 * próxima, minutos sentados y reservas del turno. `serviceId`: id de turno,
 * "all" para todo el día o vacío para el turno en curso.
 */
export async function getLiveFloor(
  venueId: string,
  options: { serviceId?: string | null; now?: Date } = {},
): Promise<LiveFloor | null> {
  const now = options.now ?? new Date();
  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
    select: {
      timezone: true,
      bufferMinutes: true,
      capacityMode: true,
      services: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          schedules: {
            select: { dayOfWeek: true, openTime: true, closeTime: true, isActive: true },
          },
        },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!venue) return null;
  const tz = venue.timezone;
  const date = formatInTimeZone(now, tz, "yyyy-MM-dd");
  const { start, end } = getDayBounds(date, tz);

  const [layout, rows, blockedRows] = await Promise.all([
    getFloorLayout(venueId),
    prisma.reservation.findMany({
      where: {
        venueId,
        // Incluye la madrugada anterior por si un turno cruza medianoche.
        dateTime: { gte: new Date(start.getTime() - 6 * 60 * 60_000), lt: end },
        status: { not: "CANCELLED" },
      },
      include: {
        guest: { select: { firstName: true, lastName: true, phone: true } },
        service: { select: { name: true } },
        tables: { select: { tableId: true } },
        statusHistory: {
          where: { toStatus: "SEATED" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true },
        },
      },
      orderBy: { dateTime: "asc" },
    }),
    prisma.table.findMany({
      where: { zone: { venueId }, status: "BLOCKED" },
      select: { id: true },
    }),
  ]);

  // Reservas de la madrugada anterior solo si siguen activas.
  const dayRows = rows.filter(
    (r) => r.dateTime >= start || (ACTIVE_RESERVATION_STATUSES as readonly string[]).includes(r.status),
  );

  const local = toZonedTime(now, tz);
  const requested = options.serviceId;
  const serviceId =
    requested === "all"
      ? null
      : (venue.services.find((s) => s.id === requested)?.id ??
        pickServiceForInstant(venue.services, local.getDay(), local.getHours() * 60 + local.getMinutes())
          ?.id ??
        null);

  const tableNames = new Map(
    layout.zones.flatMap((z) => z.tables.map((t) => [t.id, t.name] as const)),
  );

  const reservations: LiveReservation[] = dayRows
    .filter((r) => !serviceId || r.serviceId === serviceId)
    .map((r) => {
      const tableIds = r.tables.map((t) => t.tableId);
      return {
        id: r.id,
        guestName: `${r.guest.firstName} ${r.guest.lastName ?? ""}`.trim(),
        phone: r.guest.phone,
        partySize: r.partySize,
        dateTime: r.dateTime.toISOString(),
        timeLabel: formatInTimeZone(r.dateTime, tz, "HH:mm"),
        endLabel: formatInTimeZone(
          new Date(r.dateTime.getTime() + r.durationMinutes * 60_000),
          tz,
          "HH:mm",
        ),
        durationMinutes: r.durationMinutes,
        status: r.status,
        displayStatus: effectiveStatus(r, now),
        serviceId: r.serviceId,
        serviceName: r.service.name,
        source: r.source,
        notes: r.notes,
        allergies: r.allergies,
        occasion: r.occasion,
        tableIds,
        tableNames: tableIds
          .map((id) => tableNames.get(id))
          .filter((n): n is string => Boolean(n))
          .sort(naturalSort.compare),
        seatedAt: r.statusHistory[0]?.createdAt.toISOString() ?? null,
      };
    });

  const allActive = extendSeatedOvertime(dayRows.map((r) => ({
    dateTime: r.dateTime,
    partySize: r.partySize,
    durationMinutes: r.durationMinutes,
    status: r.status as string,
    tableIds: r.tables.map((t) => t.tableId),
  })), now);
  const byTable = new Map<string, LiveReservation[]>();
  for (const r of reservations) {
    for (const id of r.tableIds) {
      const list = byTable.get(id) ?? [];
      list.push(r);
      byTable.set(id, list);
    }
  }
  const blockedIds = new Set(blockedRows.map((t) => t.id));

  const zones: LiveZone[] = layout.zones.map((zone) => {
    const tables: LiveTable[] = zone.tables.map((table) => {
      const own = (byTable.get(table.id) ?? []).map((r) => ({
        ...r,
        dateTime: new Date(r.dateTime),
        seatedAt: r.seatedAt ? new Date(r.seatedAt) : null,
      }));
      const blocked = blockedIds.has(table.id);
      const info = computeTableLiveState({
        blocked,
        reservations: own,
        now,
        bufferMinutes: venue.bufferMinutes,
      });
      return {
        ...table,
        zoneId: zone.id,
        blocked,
        state: info.state,
        currentId: info.current?.id ?? null,
        nextId: info.next?.id ?? null,
        seatedMinutes: info.seatedMinutes ?? null,
        overtime: info.overtime,
        upcomingCount: info.upcomingCount,
        freeMinutes:
          info.state === "FREE"
            ? minutesUntilNextReservation([table.id], now, allActive, venue.bufferMinutes)
            : null,
      };
    });
    const byId = new Map(reservations.map((r) => [r.id, r]));
    const stats = summarizeFloor(
      tables.map((t) => ({
        maxCapacity: t.maxCapacity,
        live: {
          state: t.state,
          current: t.currentId ? byId.get(t.currentId) : undefined,
        },
      })),
    );
    return {
      id: zone.id,
      name: zone.name,
      layoutWidth: zone.layoutWidth,
      layoutHeight: zone.layoutHeight,
      backgroundUrl: zone.backgroundUrl,
      tables,
      elements: zone.elements,
      combinations: zone.combinations,
      stats,
    };
  });

  const byId = new Map(reservations.map((r) => [r.id, r]));
  return {
    generatedAt: now.toISOString(),
    date,
    nowLabel: formatInTimeZone(now, tz, "HH:mm"),
    timezone: tz,
    capacityMode: venue.capacityMode,
    services: venue.services.map((s) => ({ id: s.id, name: s.name })),
    serviceId,
    zones,
    reservations,
    stats: summarizeFloor(
      zones.flatMap((z) =>
        z.tables.map((t) => ({
          maxCapacity: t.maxCapacity,
          live: { state: t.state, current: t.currentId ? byId.get(t.currentId) : undefined },
        })),
      ),
    ),
  };
}
