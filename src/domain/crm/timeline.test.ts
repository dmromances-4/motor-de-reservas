import { describe, expect, it } from "vitest";
import { buildGuestTimeline } from "./timeline";
import { anonymizedGuestData, exportFileName, toJsonable } from "./gdpr";

const d = (iso: string) => new Date(iso);

describe("buildGuestTimeline", () => {
  it("une reservas, notas, emails, reseñas, campañas y consentimiento ordenados", () => {
    const items = buildGuestTimeline({
      reservations: [
        { id: "r1", dateTime: d("2026-03-01T20:00:00Z"), partySize: 2, status: "NO_SHOW", source: "WIDGET", notes: null },
      ],
      notes: [{ id: "n1", body: "Prefiere ventana", pinned: true, createdAt: d("2026-03-05T10:00:00Z"), authorName: "Eva" }],
      notifications: [
        { id: "m1", type: "CONFIRMATION", status: "SENT", recipient: "a@b.es", createdAt: d("2026-02-20T10:00:00Z"), sentAt: d("2026-02-20T10:01:00Z"), reservationId: "r1" },
      ],
      reviews: [{ id: "v1", rating: 5, comment: "Genial", createdAt: d("2026-04-01T10:00:00Z") }],
      deliveries: [
        { id: "c1", campaignName: "Primavera", channel: "EMAIL", status: "SENT", createdAt: d("2026-02-01T10:00:00Z"), sentAt: null },
      ],
      events: [
        { id: "e1", type: "CONSENT_CHANGED", data: { marketingEmail: true, source: "BOOKING" }, actorName: null, createdAt: d("2026-02-19T10:00:00Z") },
        { id: "e2", type: "DESCONOCIDO", data: null, actorName: null, createdAt: d("2026-02-19T10:00:00Z") },
      ],
    });
    expect(items.map((i) => i.kind)).toEqual(["review", "note", "reservation", "email", "consent", "campaign"]);
    expect(items.find((i) => i.kind === "reservation")).toMatchObject({ tone: "danger", href: "/dashboard/reservations/r1" });
    expect(items.find((i) => i.kind === "consent")?.detail).toBe("Acepta: Email · Formulario de reserva");
    expect(items.find((i) => i.kind === "note")?.title).toBe("Nota fijada");
  });
});

describe("RGPD", () => {
  it("anonimiza datos personales y conserva un identificador", () => {
    const now = d("2026-11-21T10:00:00Z");
    const data = anonymizedGuestData("cmabc123xyz789", now);
    expect(data).toMatchObject({
      firstName: "Cliente anonimizado",
      lastName: "#XYZ789",
      email: null,
      phone: null,
      marketingEmail: false,
      anonymizedAt: now,
    });
    expect(Object.keys(data)).not.toContain("visitCount");
    expect(Object.keys(data)).not.toContain("lifetimeSpendCents");
  });

  it("toJsonable y nombre de fichero", () => {
    expect(toJsonable({ a: d("2026-01-01T00:00:00Z"), b: undefined, c: [1, null] })).toEqual({
      a: "2026-01-01T00:00:00.000Z",
      c: [1, null],
    });
    expect(exportFileName({ firstName: "José", lastName: "Núñez" }, d("2026-11-21T00:00:00Z"))).toBe(
      "datos-cliente-jose-nunez-2026-11-21.json",
    );
  });
});
