import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getSettingsContext } from "@/lib/settings-context";
import { getWidgetConfig } from "@/domain/widget/service";
import { buildEmbedSnippets } from "@/domain/widget/config";
import { WidgetConfigurator } from "@/components/settings/widget-configurator";
import { appBaseUrl } from "@/lib/google";
import { HelpLink } from "@/components/dashboard/help-link";

export default async function WidgetSettingsPage() {
  const ctx = await getSettingsContext();
  if (!ctx) return null;
  const [config, venue] = await Promise.all([
    getWidgetConfig(ctx.venue.id),
    prisma.venue.findUniqueOrThrow({ where: { id: ctx.venue.id }, select: { termsText: true } }),
  ]);
  if (!config) return null;

  const baseUrl = appBaseUrl().replace(/\/$/, "");
  const { directUrl } = buildEmbedSnippets(baseUrl, ctx.venue.slug, { language: config.defaultLanguage });
  const [qrPng, qrSvg] = await Promise.all([
    QRCode.toDataURL(directUrl, { width: 640, margin: 2, errorCorrectionLevel: "M" }),
    QRCode.toString(directUrl, { type: "svg", margin: 2, errorCorrectionLevel: "M" }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <HelpLink guide="widget" />
      </div>
      <WidgetConfigurator
        venueId={ctx.venue.id}
        slug={ctx.venue.slug}
        baseUrl={baseUrl}
        config={config}
        termsText={venue.termsText}
        qrPng={qrPng}
        qrSvg={qrSvg}
        readOnly={!ctx.access.canEdit}
      />
    </div>
  );
}
