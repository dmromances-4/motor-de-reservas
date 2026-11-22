"use client";

import { useState, useTransition } from "react";
import { Check, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageUploadButton } from "@/components/settings/image-upload";
import { cn } from "@/lib/utils";
import { WIDGET_PALETTE, readableTextOn } from "@/domain/onboarding/wizard-schemas";
import { saveWidgetStepAction } from "@/app/actions/onboarding";
import type { StepProps } from "./onboarding-wizard";
import { Card, StepFooter, StepHeader } from "./shared";

export function StepWidget({ data, onSaved, onBack }: StepProps) {
  const [color, setColor] = useState(data.venue.primaryColor);
  const [logoUrl, setLogoUrl] = useState<string | null>(data.venue.logoUrl);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const valid = /^#[0-9a-fA-F]{6}$/.test(color);

  function submit() {
    if (!valid) return setError("Elige un color válido.");
    setError(null);
    startTransition(async () => {
      const problem = onSaved(await saveWidgetStepAction(data.venue.id, { primaryColor: color, logoUrl }));
      if (problem) setError(problem);
    });
  }

  return (
    <div>
      <StepHeader
        eyebrow="Paso 5 de 6"
        title="Personaliza tu widget"
        description="Tu color y tu logo en la página de reservas, para que tus clientes la reconozcan como tuya."
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <Card title="Color principal">
            <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Color principal">
              {WIDGET_PALETTE.map((c) => {
                const selected = c.toLowerCase() === color.toLowerCase();
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`Color ${c}`}
                    onClick={() => setColor(c)}
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full ring-offset-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                      selected && "ring-2 ring-[var(--ink)]",
                    )}
                    style={{ backgroundColor: c }}
                  >
                    {selected && <Check className="h-4 w-4" style={{ color: readableTextOn(c) }} aria-hidden />}
                  </button>
                );
              })}
            </div>
            <label className="mt-4 flex items-center gap-3 text-sm text-[var(--text)]">
              <input
                type="color"
                value={valid ? color : "#1a1a2e"}
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-14 cursor-pointer rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] p-1"
                aria-label="Elegir otro color"
              />
              Otro color de tu marca
              <code className="rounded bg-[var(--bg-2)] px-2 py-0.5 text-xs">{color}</code>
            </label>
          </Card>
          <Card title="Logo" description="PNG o JPG cuadrado, a ser posible con fondo transparente.">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="Logo" className="h-full w-full object-contain" />
                ) : (
                  <ImageIcon className="h-6 w-6 text-[var(--muted-2)]" aria-hidden />
                )}
              </div>
              <ImageUploadButton venueId={data.venue.id} label={logoUrl ? "Cambiar logo" : "Subir logo"} onUploaded={([url]) => url && setLogoUrl(url)} />
              {logoUrl && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setLogoUrl(null)}>
                  Quitar
                </Button>
              )}
            </div>
          </Card>
        </div>
        <Card title="Así lo verán tus clientes">
          <WidgetPreview name={data.venue.name} color={valid ? color : "#1a1a2e"} logoUrl={logoUrl} cover={data.venue.coverImageUrl} />
        </Card>
      </div>
      <StepFooter onBack={onBack} onNext={submit} pending={pending} error={error} nextLabel="Guardar y terminar" />
    </div>
  );
}

function WidgetPreview({ name, color, logoUrl, cover }: { name: string; color: string; logoUrl: string | null; cover: string | null }) {
  const text = readableTextOn(color);
  const times = ["13:00", "13:15", "13:30", "14:00", "20:30", "21:00"];
  return (
    <div aria-hidden className="mx-auto max-w-sm overflow-hidden rounded-2xl border border-[var(--line)] bg-white shadow-soft">
      <div className="relative h-24" style={{ backgroundColor: color }}>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="h-full w-full object-cover opacity-80" />
        )}
      </div>
      <div className="px-5 pb-5">
        <div className="-mt-7 flex items-end gap-3">
          <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-white shadow">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-full w-full object-contain" />
            ) : (
              <span className="text-lg font-bold" style={{ color }}>
                {name.slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
          <p className="pb-1 text-base font-semibold text-gray-900">{name}</p>
        </div>
        <p className="mt-4 text-xs font-medium uppercase tracking-wide text-gray-500">Sábado · 2 personas</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {times.map((t, i) => (
            <span
              key={t}
              className="rounded-lg border px-2 py-1.5 text-center text-sm font-medium"
              style={i === 2 ? { backgroundColor: color, borderColor: color, color: text } : { borderColor: "#e5e7eb", color: "#1f2937" }}
            >
              {t}
            </span>
          ))}
        </div>
        <span className="mt-4 block rounded-xl py-2.5 text-center text-sm font-semibold" style={{ backgroundColor: color, color: text }}>
          Reservar mesa
        </span>
      </div>
    </div>
  );
}
