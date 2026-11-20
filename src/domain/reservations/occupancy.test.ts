import { describe, expect, it } from "vitest";
import { computeServiceOccupancy } from "./occupancy";

const services = [
  { id: "cena", name: "Cena", sortOrder: 2, openToday: true },
  { id: "comida", name: "Comida", sortOrder: 1, openToday: true },
  { id: "brunch", name: "Brunch", sortOrder: 0, openToday: false },
];

const tables = [
  { id: "t1", maxCapacity: 4 },
  { id: "t2", maxCapacity: 4 },
  { id: "t3", maxCapacity: 6, status: "BLOCKED" },
];

describe("computeServiceOccupancy", () => {
  it("agrupa pax y mesas por turno, ordenado y sin turnos cerrados vacíos", () => {
    const result = computeServiceOccupancy({
      services,
      capacityMode: "tables",
      totalCapacity: 50,
      tables,
      reservations: [
        { serviceId: "comida", partySize: 2, status: "SEATED", tableIds: ["t1"] },
        { serviceId: "comida", partySize: 4, status: "CONFIRMED", tableIds: ["t2"] },
        { serviceId: "comida", partySize: 3, status: "CANCELLED", tableIds: ["t1"] },
        { serviceId: "cena", partySize: 5, status: "NO_SHOW", tableIds: ["t2"] },
        { serviceId: "cena", partySize: 2, status: "ARRIVED" },
      ],
    });

    expect(result.map((r) => r.serviceId)).toEqual(["comida", "cena"]);
    const [comida, cena] = result;
    expect(comida).toMatchObject({
      reservedPax: 6,
      inHousePax: 2,
      reservationCount: 2,
      capacity: 8,
      occupiedTables: 2,
      totalTables: 3,
    });
    expect(cena).toMatchObject({
      reservedPax: 2,
      inHousePax: 2,
      occupiedTables: 0,
    });
  });

  it("muestra un turno sin horario hoy si tiene reservas", () => {
    const result = computeServiceOccupancy({
      services,
      capacityMode: "simple",
      totalCapacity: 40,
      tables: [],
      reservations: [{ serviceId: "brunch", partySize: 4, status: "CONFIRMED" }],
    });
    expect(result.map((r) => r.serviceId)).toEqual(["brunch", "comida", "cena"]);
    expect(result[0].capacity).toBe(40);
  });

  it("una mesa liberada cuenta como pax del turno pero no como mesa ocupada", () => {
    const [comida] = computeServiceOccupancy({
      services: [services[1]],
      capacityMode: "simple",
      totalCapacity: 30,
      tables,
      reservations: [
        { serviceId: "comida", partySize: 4, status: "RELEASED", tableIds: ["t1"] },
      ],
    });
    expect(comida.reservedPax).toBe(4);
    expect(comida.inHousePax).toBe(0);
    expect(comida.occupiedTables).toBe(0);
    expect(comida.capacity).toBe(30);
  });
});
