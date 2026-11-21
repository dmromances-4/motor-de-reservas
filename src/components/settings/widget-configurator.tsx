"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Copy, Download, ExternalLink, Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BookingWidget } from "@/components/booking/booking-widget";
import { saveWidgetAction } from "@/app/actions/settings";
import {
  WIDGET_FONTS,
  WIDGET_FONT_KEYS,
  WIDGET_LANGUAGES,
  WIDGET_LANGUAGE_KEYS,
  buildEmbedSnippets,
  contrastWarnings,
  widgetSettingsSchema,
  type WidgetConfig,
} from "@/domain/widget/config";
import { Field, SaveBar, SettingsSection, Toggle, selectClass, textareaClass, useSettingsForm } from "./form-kit";
import { ImageThumb, ImageUploadButton } from "./image-upload";
import { cn } from "@/lib/utils";

const PALETTES = [
  { name: "Clásico", primaryColor: "#1a1a2e", buttonTextColor: "#ffffff", backgroundColor: "#ffffff", textColor: "#1f2937" },
  { name: "Terracota", primaryColor: "#b4532a", buttonTextColor: "#ffffff", backgroundColor: "#fffaf5", textColor: "#3b2416" },
  { name: "Oliva", primaryColor: "#4d5f2b", buttonTextColor: "#ffffff", backgroundColor: "#fbfbf4", textColor: "#23291a" },
  { name: "Noche", primaryColor: "#e3b341", buttonTextColor: "#111111", backgroundColor: "#16161d", textColor: "#f4f4f5" },
];

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      {(p) => (
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label={`${label} (selector)`}
            className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-[var(--line-strong)] bg-transparent p-1"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          <Input {...p} value={value} maxLength={7} onChange={(e) => onChange(e.target.value)} className="font-mono uppercase" />
        </div>
      )}
    </Field>
  );
}

function CopyBlock({ title, description, code }: { title: string; description: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2 rounded-xl border border-[var(--line)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--ink)]">{title}</p>
          <p className="text-xs text-[var(--muted)]">{description}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
          <span aria-live="polite">{copied ? "Copiado" : "Copiar"}</span>
        </Button>
      </div>
      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-[var(--ink)] p-3 text-xs leading-relaxed text-zinc-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function WidgetConfigurator({
  venueId,
  slug,
  baseUrl,
  config,
  termsText,
  qrPng,
  qrSvg,
  readOnly,
}: {
  venueId: string;
  slug: string;
  baseUrl: string;
  config: WidgetConfig;
  termsText: string | null;
  qrPng: string;
  qrSvg: string;
  readOnly: boolean;
}) {
  const router = useRouter();
  const form = useSettingsForm({ ...config, welcomeMessage: config.welcomeMessage ?? "", logoUrl: config.logoUrl ?? "" });
  const v = form.values;
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [buttonLabel, setButtonLabel] = useState("Reservar mesa");

  const previewConfig = useMemo<WidgetConfig | null>(() => {
    const parsed = widgetSettingsSchema.safeParse(v);
    return parsed.success ? parsed.data : null;
  }, [v]);
  const warnings = previewConfig ? contrastWarnings(previewConfig) : [];
  const snippets = buildEmbedSnippets(baseUrl, slug, {
    language: v.defaultLanguage,
    buttonLabel,
    color: v.primaryColor,
  });

  function onSave() {
    form.save(
      async (values) => {
        const result = await saveWidgetAction(venueId, values);
        if (result.ok) router.refresh();
        return result;
      },
      (values) => {
        const parsed = widgetSettingsSchema.safeParse(values);
        return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Revisa los datos");
      },
    );
  }

  function download(href: string, name: string) {
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
  }

  return (
    <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
      <div className="min-w-0 space-y-6">
        <fieldset disabled={readOnly} className="min-w-0 space-y-6">
          <SettingsSection title="Apariencia" description="Colores, tipografía y logo del widget. La vista previa se actualiza al momento.">
            <div className="flex flex-wrap gap-2" aria-label="Paletas sugeridas">
              {PALETTES.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => form.setValues((cur) => ({ ...cur, ...p }))}
                  className="flex items-center gap-2 rounded-full border border-[var(--line-strong)] px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
                >
                  <span aria-hidden className="flex">
                    <span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ background: p.primaryColor }} />
                    <span className="-ml-1 h-3.5 w-3.5 rounded-full border border-black/10" style={{ background: p.backgroundColor }} />
                  </span>
                  {p.name}
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ColorField label="Color principal" value={v.primaryColor} onChange={(c) => form.set("primaryColor", c)} />
              <ColorField label="Texto de los botones" value={v.buttonTextColor} onChange={(c) => form.set("buttonTextColor", c)} />
              <ColorField label="Fondo" value={v.backgroundColor} onChange={(c) => form.set("backgroundColor", c)} />
              <ColorField label="Texto" value={v.textColor} onChange={(c) => form.set("textColor", c)} />
            </div>
            {warnings.length > 0 && (
              <ul role="alert" className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {warnings.map((w) => (
                  <li key={w} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {w} Algunos clientes no podrán leerlo bien.
                  </li>
                ))}
              </ul>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tipografía">
                {(p) => (
                  <select {...p} className={selectClass} value={v.fontFamily} onChange={(e) => form.set("fontFamily", e.target.value as WidgetConfig["fontFamily"])}>
                    {WIDGET_FONT_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {WIDGET_FONTS[k].label}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label={`Redondeo de esquinas: ${v.borderRadius}px`}>
                {(p) => (
                  <input
                    {...p}
                    type="range"
                    min={0}
                    max={24}
                    className="h-11 w-full accent-[var(--teal-deep)]"
                    value={v.borderRadius}
                    onChange={(e) => form.set("borderRadius", Number(e.target.value))}
                  />
                )}
              </Field>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-[var(--ink)]">Logo</p>
              <div className="flex flex-wrap items-start gap-4">
                {v.logoUrl && <ImageThumb src={v.logoUrl} alt="Logo" onRemove={() => form.set("logoUrl", "")} disabled={readOnly} />}
                <ImageUploadButton venueId={venueId} disabled={readOnly} label={v.logoUrl ? "Cambiar logo" : "Subir logo"} onUploaded={([url]) => form.set("logoUrl", url)} />
              </div>
            </div>
          </SettingsSection>

          <SettingsSection title="Idioma y bienvenida">
            <Field label="Idioma por defecto" hint="El cliente puede cambiarlo con ?lang=es|ca|en en el enlace.">
              {(p) => (
                <select
                  {...p}
                  className={cn(selectClass, "max-w-xs")}
                  value={v.defaultLanguage}
                  onChange={(e) => form.set("defaultLanguage", e.target.value as WidgetConfig["defaultLanguage"])}
                >
                  {WIDGET_LANGUAGE_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {WIDGET_LANGUAGES[k]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Mensaje de bienvenida" hint={`${v.welcomeMessage.length}/280 · Aparece arriba del formulario.`}>
              {(p) => (
                <textarea
                  {...p}
                  className={textareaClass}
                  rows={3}
                  maxLength={280}
                  placeholder="¡Hola! Reserva tu mesa en 1 minuto. Para grupos de más de 10 llámanos."
                  value={v.welcomeMessage}
                  onChange={(e) => form.set("welcomeMessage", e.target.value)}
                />
              )}
            </Field>
          </SettingsSection>

          <SettingsSection title="Datos que se piden" description="Nombre y email siempre son obligatorios.">
            <Toggle label="Teléfono obligatorio" description="Recomendado si confirmas o avisas por SMS/WhatsApp." checked={v.phoneRequired} onChange={(x) => form.set("phoneRequired", x)} disabled={readOnly} />
            <Toggle label="Alergias e intolerancias" checked={v.askAllergies} onChange={(x) => form.set("askAllergies", x)} disabled={readOnly} />
            <Toggle label="Ocasión" description="Cumpleaños, aniversario, comida de empresa…" checked={v.askOccasion} onChange={(x) => form.set("askOccasion", x)} disabled={readOnly} />
            <Toggle label="Notas para el restaurante" checked={v.askNotes} onChange={(x) => form.set("askNotes", x)} disabled={readOnly} />
            <Toggle label="Código descuento" checked={v.askPromoCode} onChange={(x) => form.set("askPromoCode", x)} disabled={readOnly} />
          </SettingsSection>
        </fieldset>

        <SaveBar dirty={form.dirty} pending={form.pending} status={form.status} onSave={onSave} onReset={form.reset} readOnly={readOnly} />

        <SettingsSection
          title="Canales: añade el widget a tu web"
          description="Elige cómo quieres que tus clientes reserven. Los códigos usan la configuración guardada."
        >
          <CopyBlock title="Enlace directo" description="Para Instagram, Google Business, WhatsApp o email." code={snippets.directUrl} />
          <CopyBlock title="Script (recomendado)" description="Pégalo donde quieras que aparezca el formulario. Se ajusta solo de alto." code={snippets.script} />
          <Field label="Texto del botón flotante" className="max-w-xs">
            {(p) => <Input {...p} value={buttonLabel} maxLength={30} onChange={(e) => setButtonLabel(e.target.value)} />}
          </Field>
          <CopyBlock title="Botón flotante" description="Un botón fijo en la esquina que abre el widget en una ventana." code={snippets.floatingButton} />
          <CopyBlock title="Iframe" description="Para webs que no permiten scripts (Wix, Squarespace…)." code={snippets.iframe} />
          <div className="flex flex-wrap items-center gap-5 rounded-xl border border-[var(--line)] p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrPng} alt="Código QR del enlace de reservas" className="h-32 w-32 rounded-lg border border-[var(--line)]" />
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[var(--ink)]">Código QR</p>
              <p className="text-xs text-[var(--muted)]">Para mesas, carta, escaparate o tarjetas. Abre el enlace directo.</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => download(qrPng, `reservas-${slug}.png`)}>
                  <Download className="h-3.5 w-3.5" aria-hidden /> PNG
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => download(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`, `reservas-${slug}.svg`)}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden /> SVG (imprenta)
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <a href={snippets.directUrl} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Abrir widget
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </SettingsSection>
      </div>

      <div className="order-first min-w-0 2xl:order-none">
        <div className="space-y-3 2xl:sticky 2xl:top-24">
          <div className="flex items-center justify-between">
            <p className="font-display text-sm font-semibold text-[var(--ink)]">Vista previa en vivo</p>
            <div className="flex rounded-full border border-[var(--line)] p-0.5" role="group" aria-label="Tamaño de la vista previa">
              <button
                type="button"
                aria-pressed={device === "desktop"}
                onClick={() => setDevice("desktop")}
                className={cn("rounded-full px-2.5 py-1", device === "desktop" && "bg-[var(--ink)] text-white")}
              >
                <Monitor className="h-4 w-4" aria-label="Escritorio" />
              </button>
              <button
                type="button"
                aria-pressed={device === "mobile"}
                onClick={() => setDevice("mobile")}
                className={cn("rounded-full px-2.5 py-1", device === "mobile" && "bg-[var(--ink)] text-white")}
              >
                <Smartphone className="h-4 w-4" aria-label="Móvil" />
              </button>
            </div>
          </div>
          <div className="rounded-2xl border border-dashed border-[var(--line-strong)] bg-[var(--bg-2)] p-4">
            <div className={cn("mx-auto transition-all", device === "mobile" ? "max-w-[360px]" : "max-w-[520px]")}>
              {previewConfig ? (
                <BookingWidget slug={slug} preview={{ config: previewConfig, termsText }} />
              ) : (
                <p className="p-6 text-center text-sm text-[var(--muted)]">Corrige los colores para ver la vista previa.</p>
              )}
            </div>
          </div>
          {form.dirty && <p className="text-xs text-[var(--muted)]">La vista previa muestra cambios aún sin guardar.</p>}
        </div>
      </div>
    </div>
  );
}
