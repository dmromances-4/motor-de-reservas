"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CreditCard, Plus, ShieldOff, Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { savePoliciesAction } from "@/app/actions/settings";
import { policiesSchema } from "@/domain/venue/booking-rules";
import { formatCents, type GuaranteeMode } from "@/domain/payments/guarantee";
import { Field, SaveBar, SettingsSection, centsToEuros, eurosToCents, numOrNull, textareaClass, useSettingsForm } from "./form-kit";
import { cn } from "@/lib/utils";

export type PoliciesView = {
  cancellationHours: number;
  guaranteeMode: string;
  depositPerPersonCents: number;
  guaranteeMinPartySize: number | null;
  guaranteeDates: string[];
  noShowFeeCents: number;
  termsText: string | null;
  depositAmountCents: number;
  marketplaceCommissionBps: number;
  currency: string;
};

const MODES: Array<{ id: GuaranteeMode; title: string; text: string; icon: typeof CreditCard }> = [
  { id: "NONE", title: "Sin garantía", text: "El cliente reserva sin dar datos de pago.", icon: ShieldOff },
  { id: "CARD", title: "Tarjeta en garantía", text: "Se guarda la tarjeta (Stripe) y solo se cobra si no se presenta.", icon: CreditCard },
  { id: "DEPOSIT", title: "Depósito por persona", text: "Se cobra al reservar y se descuenta de la cuenta.", icon: Wallet },
];

const TERMS_TEMPLATE = (hours: number) =>
  `Puedes cancelar o modificar tu reserva sin coste hasta ${hours} horas antes. Te guardamos la mesa 15 minutos de cortesía. Si vais a venir más o menos personas, avísanos. Para grupos y fechas señaladas puede pedirse una garantía.`;

function toInput(v: ReturnType<typeof initial>) {
  return {
    cancellationHours: Number(v.cancellationHours),
    guaranteeMode: v.guaranteeMode,
    depositPerPersonCents: eurosToCents(v.depositPerPerson),
    guaranteeMinPartySize: v.appliesTo === "groups" ? numOrNull(v.guaranteeMinPartySize) : null,
    guaranteeDates: v.appliesTo === "all" ? [] : v.guaranteeDates,
    noShowFeeCents: eurosToCents(v.noShowFee),
    termsText: v.termsText,
    depositAmountCents: eurosToCents(v.marketplaceDeposit),
  };
}

function initial(p: PoliciesView) {
  return {
    cancellationHours: String(p.cancellationHours),
    guaranteeMode: (["NONE", "CARD", "DEPOSIT"].includes(p.guaranteeMode) ? p.guaranteeMode : "NONE") as GuaranteeMode,
    depositPerPerson: centsToEuros(p.depositPerPersonCents),
    appliesTo: (p.guaranteeMinPartySize ? "groups" : p.guaranteeDates.length ? "dates" : "all") as "all" | "groups" | "dates",
    guaranteeMinPartySize: p.guaranteeMinPartySize ? String(p.guaranteeMinPartySize) : "6",
    guaranteeDates: p.guaranteeDates,
    noShowFee: centsToEuros(p.noShowFeeCents),
    termsText: p.termsText ?? "",
    marketplaceDeposit: centsToEuros(p.depositAmountCents),
  };
}

export function PoliciesForm({
  venueId,
  policies,
  readOnly,
  stripeConfigured,
}: {
  venueId: string;
  policies: PoliciesView;
  readOnly: boolean;
  stripeConfigured: boolean;
}) {
  const router = useRouter();
  const form = useSettingsForm(initial(policies));
  const v = form.values;
  const [newDate, setNewDate] = useState("");
  const money = (euros: string) => formatCents(eurosToCents(euros), policies.currency);

  function onSave() {
    form.save(
      async (values) => {
        const result = await savePoliciesAction(venueId, toInput(values));
        if (result.ok) router.refresh();
        return result;
      },
      (values) => {
        if (values.guaranteeMode !== "NONE" && values.appliesTo === "dates" && values.guaranteeDates.length === 0) {
          return "Añade al menos una fecha o elige «todas las reservas»";
        }
        const parsed = policiesSchema.safeParse(toInput(values));
        return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Revisa los datos");
      },
    );
  }

  const appliesText =
    v.appliesTo === "groups"
      ? `grupos de ${v.guaranteeMinPartySize || "?"} o más personas${v.guaranteeDates.length ? " y en las fechas marcadas" : ""}`
      : v.appliesTo === "dates"
        ? "las fechas marcadas"
        : "todas las reservas online";

  return (
    <div className="space-y-6">
      <fieldset disabled={readOnly} className="min-w-0 space-y-6">
        <SettingsSection title="Cancelación" description="Se muestra al cliente en el widget y en los emails.">
          <Field label="Cancelación gratuita hasta (horas antes)" className="max-w-xs" hint="0 = se puede cancelar en cualquier momento.">
            {(p) => (
              <Input {...p} type="number" min={0} max={336} value={v.cancellationHours} onChange={(e) => form.set("cancellationHours", e.target.value)} />
            )}
          </Field>
        </SettingsSection>

        <SettingsSection title="Garantía de la reserva" description="Reduce los no-shows pidiendo tarjeta o un depósito con Stripe al reservar online.">
          {!stripeConfigured && v.guaranteeMode !== "NONE" && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Stripe no está configurado en este servidor: los clientes que necesiten garantía no podrán completar la reserva online hasta que se configure.
            </p>
          )}
          <div role="radiogroup" aria-label="Tipo de garantía" className="grid gap-3 md:grid-cols-3">
            {MODES.map((m) => {
              const Icon = m.icon;
              const selected = v.guaranteeMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => form.set("guaranteeMode", m.id)}
                  className={cn(
                    "flex flex-col gap-1 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] disabled:cursor-not-allowed",
                    selected ? "border-[var(--ink)] bg-[var(--bg-2)]" : "border-[var(--line)] hover:border-[var(--line-strong)]",
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                    <Icon className="h-4 w-4" aria-hidden /> {m.title}
                  </span>
                  <span className="text-xs text-[var(--muted)]">{m.text}</span>
                </button>
              );
            })}
          </div>

          {v.guaranteeMode !== "NONE" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                {v.guaranteeMode === "DEPOSIT" ? (
                  <Field label="Depósito por persona (€)">
                    {(p) => (
                      <Input {...p} inputMode="decimal" placeholder="10" value={v.depositPerPerson} onChange={(e) => form.set("depositPerPerson", e.target.value)} />
                    )}
                  </Field>
                ) : (
                  <Field label="Penalización por no-show, por persona (€)" hint="Se carga a la tarjeta al marcar la reserva como «No-show».">
                    {(p) => <Input {...p} inputMode="decimal" placeholder="20" value={v.noShowFee} onChange={(e) => form.set("noShowFee", e.target.value)} />}
                  </Field>
                )}
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-[var(--ink)]">¿Cuándo se pide?</p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cuándo se pide la garantía">
                  {(
                    [
                      ["all", "Todas las reservas"],
                      ["groups", "Solo grupos"],
                      ["dates", "Solo fechas concretas"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={v.appliesTo === id}
                      onClick={() => form.set("appliesTo", id)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                        v.appliesTo === id ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line-strong)] text-[var(--text)]",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {v.appliesTo === "groups" && (
                  <Field label="A partir de (personas)" className="max-w-xs" hint="Puedes añadir también fechas concretas abajo.">
                    {(p) => (
                      <Input {...p} type="number" min={1} max={50} value={v.guaranteeMinPartySize} onChange={(e) => form.set("guaranteeMinPartySize", e.target.value)} />
                    )}
                  </Field>
                )}
                {v.appliesTo !== "all" && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-end gap-2">
                      <Field label="Fechas en las que siempre se pide" className="w-48">
                        {(p) => <Input {...p} type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />}
                      </Field>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mb-1.5"
                        disabled={!newDate || v.guaranteeDates.includes(newDate)}
                        onClick={() => {
                          form.set("guaranteeDates", [...v.guaranteeDates, newDate].sort());
                          setNewDate("");
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden /> Añadir fecha
                      </Button>
                    </div>
                    {v.guaranteeDates.length > 0 && (
                      <ul className="flex flex-wrap gap-2">
                        {v.guaranteeDates.map((d) => (
                          <li key={d} className="flex items-center gap-1 rounded-full bg-[var(--bg-2)] px-3 py-1 text-sm">
                            {new Date(`${d}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
                            {!readOnly && (
                              <button
                                type="button"
                                aria-label={`Quitar ${d}`}
                                className="rounded-full p-0.5 hover:bg-zinc-200"
                                onClick={() => form.set("guaranteeDates", v.guaranteeDates.filter((x) => x !== d))}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <p className="rounded-xl bg-[var(--bg-2)] px-4 py-3 text-sm text-[var(--text)]">
                <strong className="text-[var(--ink)]">Lo que verá el cliente:</strong>{" "}
                {v.guaranteeMode === "DEPOSIT"
                  ? `para ${appliesText} se cobrará un depósito de ${money(v.depositPerPerson)} por persona al reservar.`
                  : `para ${appliesText} se pedirá una tarjeta en garantía; si no se presenta se cobrarán ${money(v.noShowFee)} por persona.`}
              </p>
            </>
          )}
        </SettingsSection>

        <SettingsSection
          title="Condiciones de la reserva"
          description="Texto que el cliente ve y acepta en el widget antes de confirmar. Déjalo vacío para no pedir aceptación."
          actions={
            !readOnly && !v.termsText ? (
              <Button type="button" size="sm" variant="outline" onClick={() => form.set("termsText", TERMS_TEMPLATE(Number(v.cancellationHours) || 24))}>
                Usar plantilla
              </Button>
            ) : undefined
          }
        >
          <Field label="Condiciones" hint={`${v.termsText.length}/2000 caracteres`}>
            {(p) => (
              <textarea
                {...p}
                className={textareaClass}
                rows={5}
                maxLength={2000}
                value={v.termsText}
                onChange={(e) => form.set("termsText", e.target.value)}
              />
            )}
          </Field>
        </SettingsSection>

        <SettingsSection title="Marketplace" description="Reservas que llegan desde el buscador público de restaurantes.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Depósito fijo por reserva en marketplace (€)" hint="Vacío o 0 = sin depósito.">
              {(p) => (
                <Input {...p} inputMode="decimal" value={v.marketplaceDeposit} onChange={(e) => form.set("marketplaceDeposit", e.target.value)} />
              )}
            </Field>
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-[var(--ink)]">Comisión de la plataforma</p>
              <p className="flex h-11 items-center text-sm text-[var(--text)]">
                {(policies.marketplaceCommissionBps / 100).toLocaleString("es-ES")} % por reserva del marketplace
              </p>
            </div>
          </div>
        </SettingsSection>
      </fieldset>

      <SaveBar dirty={form.dirty} pending={form.pending} status={form.status} onSave={onSave} onReset={form.reset} readOnly={readOnly} />
    </div>
  );
}
