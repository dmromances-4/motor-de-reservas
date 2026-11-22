"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, ExternalLink, Loader2, PartyPopper, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LaunchKit } from "@/domain/onboarding/launch-kit";
import { GOOGLE_BOOKING_STEPS } from "@/domain/onboarding/launch-kit-steps";
import { completeOnboardingAction, getLaunchKitAction } from "@/app/actions/onboarding";
import type { StepProps } from "./onboarding-wizard";
import { Card, StepHeader } from "./shared";

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      <span aria-live="polite">{copied ? "Copiado" : label}</span>
    </Button>
  );
}

const SNIPPET_TABS = [
  { key: "floatingButton", label: "Botón flotante", hint: "Un botón «Reservar mesa» fijo en la esquina de tu web. Pégalo antes de </body>." },
  { key: "script", label: "Widget en la página", hint: "El formulario de reserva dentro de una página (p. ej. «Reservas»)." },
  { key: "iframe", label: "Iframe", hint: "Para constructores que solo admiten iframes (Wix, Squarespace…)." },
] as const;

export function StepDone({ data, onBack }: StepProps) {
  const [kit, setKit] = useState<LaunchKit | null>(null);
  const [tab, setTab] = useState<(typeof SNIPPET_TABS)[number]["key"]>("floatingButton");
  const completed = useRef(false);
  const venueId = data.venue.id;

  useEffect(() => {
    let alive = true;
    getLaunchKitAction(venueId).then((k) => alive && setKit(k));
    if (!completed.current && !data.onboarding.completedAt) {
      completed.current = true;
      void completeOnboardingAction(venueId);
    }
    return () => {
      alive = false;
    };
  }, [venueId, data.onboarding.completedAt]);

  const activeTab = SNIPPET_TABS.find((t) => t.key === tab)!;

  return (
    <div>
      <div className="print:hidden">
        <StepHeader
          eyebrow="Paso 6 de 6"
          title="¡Listo! Ya puedes recibir reservas"
          description="Tu página de reservas está publicada. Compártela, pégala en tu web y en tu ficha de Google."
        />

        <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-[var(--teal)] bg-[var(--teal-soft)] p-5 sm:flex-row sm:items-center">
          <PartyPopper className="h-8 w-8 shrink-0 text-[var(--teal-deep)]" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[var(--ink)]">Tu enlace de reservas</p>
            {kit ? (
              <p className="mt-0.5 break-all font-mono text-sm text-[var(--ink)]">{kit.bookUrl}</p>
            ) : (
              <Loader2 className="mt-1 h-4 w-4 animate-spin text-[var(--teal-deep)]" aria-label="Cargando" />
            )}
          </div>
          {kit && (
            <div className="flex flex-wrap gap-2">
              <CopyButton value={kit.bookUrl} label="Copiar enlace" />
              <Button asChild size="sm">
                <a href={`/book/${data.venue.slug}`} target="_blank" rel="noreferrer">
                  Hacer una reserva de prueba
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              </Button>
            </div>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-5">
          <Card className="lg:col-span-3" title="Ponlo en tu web" description="Copia el código y pégalo en tu web, o envíaselo a quien te la lleve.">
            <div role="tablist" aria-label="Tipo de código" className="mb-3 flex flex-wrap gap-1.5">
              {SNIPPET_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  aria-controls="snippet-panel"
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                    tab === t.key ? "bg-[var(--ink)] text-white" : "bg-[var(--bg-2)] text-[var(--text)] hover:text-[var(--ink)]",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div id="snippet-panel" role="tabpanel">
              <p className="mb-2 text-xs text-[var(--muted)]">{activeTab.hint}</p>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-[var(--ink)] p-4 font-mono text-xs leading-relaxed text-[#dfe2f2]">
                {kit ? kit.snippets[tab] : "…"}
              </pre>
              {kit && (
                <div className="mt-3">
                  <CopyButton value={kit.snippets[tab]} label="Copiar código" />
                </div>
              )}
            </div>
          </Card>

          <Card className="lg:col-span-2" title="QR para mesas y escaparate" description="Imprímelo para que te reserven desde el móvil.">
            <div className="flex flex-col items-center gap-4">
              <div
                className="h-44 w-44 rounded-xl border border-[var(--line)] bg-white p-2 [&_svg]:h-full [&_svg]:w-full"
                role="img"
                aria-label={`Código QR que abre ${kit?.bookUrl ?? "tu página de reservas"}`}
                dangerouslySetInnerHTML={kit ? { __html: kit.qrSvg } : undefined}
              />
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => window.print()} disabled={!kit}>
                  <Printer className="h-3.5 w-3.5" aria-hidden />
                  Imprimir cartel
                </Button>
                {kit && (
                  <Button asChild size="sm" variant="outline">
                    <a href={kit.qrPng} download={`qr-reservas-${data.venue.slug}.png`}>
                      <Download className="h-3.5 w-3.5" aria-hidden />
                      Descargar PNG
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-5" title="Botón «Reservar» en tu ficha de Google" description="Que te reserven directamente desde Google Maps y el buscador, sin comisiones.">
            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {GOOGLE_BOOKING_STEPS.map((s, i) => (
                <li key={i} className="flex gap-3 rounded-xl bg-[var(--bg-2)] p-3 text-sm text-[var(--text)]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-xs font-semibold text-white">
                    {i + 1}
                  </span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
            {kit && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <CopyButton value={kit.bookUrl} label="Copiar enlace para Google" />
                <Button asChild size="sm" variant="ghost">
                  <a href="https://business.google.com/" target="_blank" rel="noreferrer">
                    Abrir Google Business Profile
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                </Button>
              </div>
            )}
          </Card>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="ghost" onClick={onBack}>
            Volver a personalizar
          </Button>
          <Button asChild size="lg">
            <Link href="/dashboard">Ir a mi panel</Link>
          </Button>
        </div>
      </div>

      {/* Cartel para imprimir: solo aparece al imprimir. */}
      {kit && (
        <div className="hidden print:flex print:min-h-[90vh] print:flex-col print:items-center print:justify-center print:gap-6 print:text-center">
          <p className="text-4xl font-bold text-black">{data.venue.name}</p>
          <p className="text-2xl text-black">Reserva tu mesa</p>
          <div className="h-80 w-80 [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: kit.qrSvg }} />
          <p className="text-lg text-black">Escanea con la cámara del móvil</p>
          <p className="font-mono text-sm text-black">{kit.bookUrl}</p>
        </div>
      )}
    </div>
  );
}
