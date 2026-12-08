import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  campaignFindUnique: vi.fn(),
  campaignUpdate: vi.fn(),
  guestFindMany: vi.fn(),
  deliveryCreate: vi.fn(),
  deliveryUpdate: vi.fn(),
  resolveSegmentGuests: vi.fn(),
  sendCampaignEmail: vi.fn(),
  sendCampaignSms: vi.fn(),
  sendCampaignWhatsapp: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    campaign: { findUnique: m.campaignFindUnique, update: m.campaignUpdate },
    guest: { findMany: m.guestFindMany },
    campaignDelivery: { create: m.deliveryCreate, update: m.deliveryUpdate },
  },
}));
vi.mock("@/domain/crm/segment-service", () => ({ resolveSegmentGuests: m.resolveSegmentGuests }));
vi.mock("./channels/email-channel", () => ({ sendCampaignEmail: m.sendCampaignEmail }));
vi.mock("./channels/sms-channel", () => ({ sendCampaignSms: m.sendCampaignSms }));
vi.mock("./channels/whatsapp-channel", () => ({ sendCampaignWhatsapp: m.sendCampaignWhatsapp }));

import { sendCampaign } from "./campaign-service";
import { campaignSkipReason, renderCampaignEmail } from "./campaign-message";
import { verifyUnsubscribeToken } from "./unsubscribe";

const base = {
  email: null as string | null,
  phone: null as string | null,
  marketingEmail: false,
  marketingSms: false,
  marketingWhatsapp: false,
  anonymizedAt: null,
};
const g = (id: string, over: Partial<typeof base>) => ({ id, firstName: id, ...base, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.AUTH_SECRET = "secreto";
  process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
  m.campaignFindUnique.mockResolvedValue({
    id: "c1",
    venueId: "v1",
    channels: ["EMAIL", "SMS"],
    segmentId: "s1",
    subject: "Novedades de {{venueName}}",
    bodyTemplate: "Hola {{firstName}} <b>",
    venue: { name: "Trattoria" },
    promoCode: null,
  });
  m.deliveryCreate.mockImplementation(async ({ data }) => ({ id: `d-${data.guestId}-${data.channel}`, ...data }));
  m.sendCampaignEmail.mockResolvedValue({ externalId: "e" });
  m.sendCampaignSms.mockResolvedValue({ externalId: "s" });
});

describe("campaignSkipReason", () => {
  it("exige consentimiento del canal y descarta emails ficticios y anonimizados", () => {
    expect(campaignSkipReason({ ...base, email: "a@b.com" }, "EMAIL")).toBe("NO_CONSENT");
    expect(campaignSkipReason({ ...base, email: "a@b.com", marketingEmail: true }, "EMAIL")).toBeNull();
    expect(campaignSkipReason({ ...base, email: "x@demo.invalid", marketingEmail: true }, "EMAIL")).toBe(
      "PLACEHOLDER_EMAIL",
    );
    expect(campaignSkipReason({ ...base, phone: "+34600", marketingSms: false, marketingEmail: true }, "SMS")).toBe(
      "NO_CONSENT",
    );
    expect(campaignSkipReason({ ...base, phone: "+34600", marketingWhatsapp: true }, "WHATSAPP")).toBeNull();
    expect(
      campaignSkipReason({ ...base, email: "a@b.com", marketingEmail: true, anonymizedAt: new Date() }, "EMAIL"),
    ).toBe("ANONYMIZED");
  });
});

describe("renderCampaignEmail", () => {
  it("escapa el cuerpo e incluye el enlace de baja visible", () => {
    const { html, text } = renderCampaignEmail({
      body: "Hola <script>x</script>",
      venueName: "Bar & Co",
      unsubscribeUrl: "https://app.example.com/baja/t?a=1&b=2",
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("Bar &amp; Co");
    expect(html).toContain('href="https://app.example.com/baja/t?a=1&amp;b=2"');
    expect(text).toContain("Darme de baja: https://app.example.com/baja/t?a=1&b=2");
  });
});

describe("sendCampaign", () => {
  it("solo envía a quien tiene consentimiento en ese canal, nunca a @demo.invalid, con enlace y cabeceras de baja", async () => {
    m.resolveSegmentGuests.mockResolvedValue([
      g("ok", { email: "ana@rest.com", marketingEmail: true, phone: "+34600000001", marketingSms: true }),
      g("sinConsent", { email: "luis@rest.com", phone: "+34600000002" }),
      g("soloSms", { email: "eva@rest.com", phone: "+34600000003", marketingSms: true }),
      g("demo", { email: "cliente1@demo.invalid", marketingEmail: true }),
    ]);

    const res = await sendCampaign("c1");
    expect(res).toEqual({ sent: 3, failed: 0, skipped: 5 });

    expect(m.sendCampaignEmail).toHaveBeenCalledTimes(1);
    const email = m.sendCampaignEmail.mock.calls[0][0];
    expect(email.to).toBe("ana@rest.com");
    expect(email.subject).toBe("Novedades de Trattoria");
    expect(email.html).toContain("Hola ok &lt;b&gt;");
    expect(email.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    const oneClick = /<(.+)>/.exec(email.headers["List-Unsubscribe"])![1];
    expect(oneClick.startsWith("https://app.example.com/api/unsubscribe?token=")).toBe(true);
    const token = new URL(oneClick).searchParams.get("token");
    expect(verifyUnsubscribeToken(token)).toEqual({ guestId: "ok", venueId: "v1", channel: "EMAIL" });
    expect(email.text).toContain("https://app.example.com/baja/");

    const smsTo = m.sendCampaignSms.mock.calls.map((c) => c[0].to);
    expect(smsTo).toEqual(["+34600000001", "+34600000003"]);
    expect(m.sendCampaignSms.mock.calls[0][0].body).toMatch(/Baja: https:\/\/app\.example\.com\/baja\//);

    const recipients = m.deliveryCreate.mock.calls.map((c) => c[0].data.recipient);
    expect(recipients).not.toContain("cliente1@demo.invalid");
    expect(recipients).not.toContain("luis@rest.com");
  });

  it("sin segmento filtra en la base por consentimiento", async () => {
    m.campaignFindUnique.mockResolvedValueOnce({
      ...(await m.campaignFindUnique()),
      segmentId: null,
    });
    m.guestFindMany.mockResolvedValue([]);
    await sendCampaign("c1");
    expect(m.guestFindMany.mock.calls[0][0].where).toMatchObject({
      venueId: "v1",
      OR: [{ marketingEmail: true }, { marketingSms: true }, { marketingWhatsapp: true }],
    });
  });
});
