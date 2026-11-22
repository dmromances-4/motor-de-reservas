"use client";

import { useState, useTransition } from "react";
import { Clock, Plus, Star, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Field, textareaClass } from "@/components/settings/form-kit";
import { ImageThumb, ImageUploadButton } from "@/components/settings/image-upload";
import { cn } from "@/lib/utils";
import { AVERAGE_TICKET_RANGES, CUISINE_TYPES, ESTABLISHMENT_TYPES } from "@/domain/venue/taxonomy";
import { DAY_SHORT, DAY_LABELS, SERVICE_PRESETS, WEEK_ORDER } from "@/domain/venue/schedules";
import type { ServiceProposal } from "@/domain/venue/opening-hours";
import { validateServiceProposals } from "@/domain/venue/opening-hours";
import { MAX_GALLERY_PHOTOS } from "@/domain/onboarding/wizard-schemas";
import { saveDetailsAction } from "@/app/actions/onboarding";
import type { StepProps } from "./onboarding-wizard";
import { Card, Chip, StepFooter, StepHeader } from "./shared";

const MAX_CUISINES = 4;

export function StepDetails({ data, onSaved, onBack }: StepProps) {
  const v = data.venue;
  const google = data.onboarding.draft.google;
  const [values, setValues] = useState({
    name: v.name,
    phone: v.phone ?? "",
    address: v.address ?? "",
    city: v.city ?? "",
    postalCode: v.postalCode ?? "",
    websiteUrl: v.websiteUrl ?? "",
    description: v.description ?? "",
    cuisineTypes: v.cuisineTypes,
    establishmentTypes: v.establishmentTypes.length ? v.establishmentTypes : ["RESTAURANT"],
    averageTicketRange: v.averageTicketRange,
  });
  const [photos, setPhotos] = useState<string[]>(
    [v.coverImageUrl, ...v.galleryUrls].filter((p): p is string => Boolean(p)).slice(0, MAX_GALLERY_PHOTOS + 1),
  );
  const [services, setServices] = useState<ServiceProposal[]>(data.services);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof typeof values>(k: K, value: (typeof values)[K]) => setValues((s) => ({ ...s, [k]: value }));
  const toggle = (k: "cuisineTypes" | "establishmentTypes", id: string, max: number) =>
    setValues((s) => {
      const list = s[k];
      if (list.includes(id)) return { ...s, [k]: list.filter((x) => x !== id) };
      if (list.length >= max) return s;
      return { ...s, [k]: [...list, id] };
    });

  function submit() {
    const issue = validateServiceProposals(services)[0];
    if (issue) {
      const name = services[issue.service]?.name;
      setError(name ? `${name}: ${issue.message}` : issue.message);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await saveDetailsAction(v.id, {
        ...values,
        coverImageUrl: photos[0] ?? null,
        galleryUrls: photos.slice(1),
        services,
      });
      const problem = onSaved(result);
      if (problem) setError(problem);
    });
  }

  return (
    <div>
      <StepHeader
        eyebrow="Paso 2 de 6"
        title="Revisa tus datos y horarios"
        description={
          google
            ? "Esto es lo que hemos encontrado en Google. Corrige lo que haga falta: tus clientes lo verán al reservar."
            : "Completa tu ficha y dinos cuándo das comidas y cenas. Podrás cambiarlo todo desde Ajustes."
        }
      />

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card title="Tu ficha">
            {google?.rating ? (
              <p className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-2)] px-3 py-1 text-xs font-medium text-[var(--text)]">
                <Star className="h-3.5 w-3.5 fill-[var(--pop)] text-[var(--pop)]" aria-hidden />
                {google.rating.toLocaleString("es-ES", { maximumFractionDigits: 1 })} en Google
                {google.reviewCount ? ` · ${google.reviewCount.toLocaleString("es-ES")} reseñas` : ""}
              </p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre" className="sm:col-span-2">
                {(p) => <Input {...p} value={values.name} onChange={(e) => set("name", e.target.value)} maxLength={80} />}
              </Field>
              <Field label="Dirección" className="sm:col-span-2">
                {(p) => <Input {...p} value={values.address} onChange={(e) => set("address", e.target.value)} maxLength={200} />}
              </Field>
              <Field label="Ciudad">
                {(p) => <Input {...p} value={values.city} onChange={(e) => set("city", e.target.value)} maxLength={80} />}
              </Field>
              <Field label="Código postal">
                {(p) => <Input {...p} value={values.postalCode} onChange={(e) => set("postalCode", e.target.value)} maxLength={10} inputMode="numeric" />}
              </Field>
              <Field label="Teléfono">
                {(p) => <Input {...p} type="tel" value={values.phone} onChange={(e) => set("phone", e.target.value)} maxLength={30} />}
              </Field>
              <Field label="Web">
                {(p) => (
                  <Input {...p} type="url" inputMode="url" placeholder="turestaurante.es" value={values.websiteUrl} onChange={(e) => set("websiteUrl", e.target.value)} maxLength={500} />
                )}
              </Field>
              <Field label="Descripción" hint="Dos o tres frases sobre tu cocina y tu ambiente." className="sm:col-span-2">
                {(p) => (
                  <textarea {...p} className={textareaClass} rows={3} maxLength={1500} value={values.description} onChange={(e) => set("description", e.target.value)} />
                )}
              </Field>
            </div>
          </Card>

          <Card title="Tipo de cocina y de local" description={`Elige hasta ${MAX_CUISINES} tipos de cocina. Ayuda a que te encuentren en el marketplace.`}>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-[var(--ink)]">Cocina</legend>
              <div className="flex flex-wrap gap-2">
                {CUISINE_TYPES.map((c) => (
                  <Chip key={c.id} selected={values.cuisineTypes.includes(c.id)} onClick={() => toggle("cuisineTypes", c.id, MAX_CUISINES)}>
                    {c.label}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-medium text-[var(--ink)]">Local</legend>
              <div className="flex flex-wrap gap-2">
                {ESTABLISHMENT_TYPES.map((c) => (
                  <Chip key={c.id} selected={values.establishmentTypes.includes(c.id)} onClick={() => toggle("establishmentTypes", c.id, 3)}>
                    {c.label}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-medium text-[var(--ink)]">Precio medio por persona</legend>
              <div className="flex flex-wrap gap-2" role="radiogroup">
                {AVERAGE_TICKET_RANGES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    role="radio"
                    aria-checked={values.averageTicketRange === r.id}
                    onClick={() => set("averageTicketRange", values.averageTicketRange === r.id ? null : r.id)}
                    className={cn(
                      "min-h-9 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
                      values.averageTicketRange === r.id
                        ? "border-[var(--teal-deep)] bg-[var(--teal-soft)] text-[var(--ink)]"
                        : "border-[var(--line-strong)] text-[var(--text)] hover:border-[var(--teal)]",
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </fieldset>
          </Card>

          <Card
            title="Fotos"
            description="La primera es la portada de tu página de reservas."
            actions={
              <ImageUploadButton
                venueId={v.id}
                multiple
                disabled={photos.length > MAX_GALLERY_PHOTOS}
                label="Subir fotos"
                onUploaded={(urls) => setPhotos((p) => [...p, ...urls].slice(0, MAX_GALLERY_PHOTOS + 1))}
              />
            }
          >
            {photos.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--line-strong)] px-4 py-6 text-center text-sm text-[var(--muted)]">
                Aún no hay fotos. Sube una de tu sala o de un plato: las páginas con foto convierten más.
              </p>
            ) : (
              <ul className="flex flex-wrap gap-3">
                {photos.map((src, i) => (
                  <li key={src} className="space-y-1">
                    <ImageThumb src={src} alt={i === 0 ? "Portada" : `Foto ${i + 1}`} onRemove={() => setPhotos((p) => p.filter((x) => x !== src))} />
                    {i === 0 ? (
                      <span className="block text-center text-xs font-semibold text-[var(--teal-deep)]">Portada</span>
                    ) : (
                      <button
                        type="button"
                        className="block w-full text-center text-xs text-[var(--muted)] underline-offset-2 hover:underline"
                        onClick={() => setPhotos((p) => [src, ...p.filter((x) => x !== src)])}
                      >
                        Usar de portada
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {google?.photoAttributions?.length ? (
              <p className="mt-3 text-xs text-[var(--muted-2)]">Fotos de Google: {google.photoAttributions.slice(0, 3).join(", ")}.</p>
            ) : null}
          </Card>
        </div>

        <div className="lg:col-span-2">
          <ServicesEditor services={services} onChange={setServices} fromGoogle={Boolean(google?.servicesFromGoogle)} weekdayText={google?.weekdayText ?? []} />
        </div>
      </div>

      <StepFooter onBack={onBack} onNext={submit} pending={pending} error={error} />
    </div>
  );
}

function ServicesEditor({
  services,
  onChange,
  fromGoogle,
  weekdayText,
}: {
  services: ServiceProposal[];
  onChange: (s: ServiceProposal[]) => void;
  fromGoogle: boolean;
  weekdayText: string[];
}) {
  const update = (i: number, s: ServiceProposal) => onChange(services.map((x, j) => (j === i ? s : x)));
  const missing = SERVICE_PRESETS.filter((p) => !services.some((s) => s.name.toLowerCase() === p.name.toLowerCase()));

  return (
    <Card
      className="lg:sticky lg:top-6"
      title="Turnos"
      description={
        fromGoogle
          ? "Propuesta hecha con tus horarios de Google. Ajústala a las horas en que aceptas reservas."
          : "Las horas en las que aceptas reservas. Te proponemos comidas y cenas: cámbialas a tu gusto."
      }
    >
      {weekdayText.length > 0 && (
        <details className="mb-4 rounded-xl bg-[var(--bg-2)] px-3 py-2 text-xs text-[var(--text)]">
          <summary className="cursor-pointer font-medium text-[var(--ink)]">Horario en Google</summary>
          <ul className="mt-2 space-y-0.5">
            {weekdayText.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="space-y-4">
        {services.map((s, i) => (
          <ServiceCard
            key={i}
            service={s}
            onChange={(next) => update(i, next)}
            onRemove={services.length > 1 ? () => onChange(services.filter((_, j) => j !== i)) : undefined}
          />
        ))}
      </div>
      {missing.length > 0 && services.length < 6 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {missing.map((p) => (
            <Button
              key={p.key}
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onChange([
                  ...services,
                  {
                    name: p.name,
                    durationMinutes: p.durationMinutes,
                    days: WEEK_ORDER.map((d) => ({ dayOfWeek: d, openTime: p.openTime, closeTime: p.closeTime })),
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Añadir {p.name.toLowerCase()}
            </Button>
          ))}
        </div>
      )}
    </Card>
  );
}

function ServiceCard({
  service,
  onChange,
  onRemove,
}: {
  service: ServiceProposal;
  onChange: (s: ServiceProposal) => void;
  onRemove?: () => void;
}) {
  const byDay = new Map(service.days.map((d) => [d.dayOfWeek, d]));
  const template = service.days[0] ?? { openTime: "13:00", closeTime: "16:00" };

  function toggleDay(day: number) {
    if (byDay.has(day)) onChange({ ...service, days: service.days.filter((d) => d.dayOfWeek !== day) });
    else
      onChange({
        ...service,
        days: [...service.days, { dayOfWeek: day, openTime: template.openTime, closeTime: template.closeTime }].sort(
          (a, b) => WEEK_ORDER.indexOf(a.dayOfWeek) - WEEK_ORDER.indexOf(b.dayOfWeek),
        ),
      });
  }

  function setTime(day: number, key: "openTime" | "closeTime", value: string) {
    onChange({ ...service, days: service.days.map((d) => (d.dayOfWeek === day ? { ...d, [key]: value } : d)) });
  }

  function applyToAll(day: number) {
    const src = byDay.get(day);
    if (!src) return;
    onChange({ ...service, days: service.days.map((d) => ({ ...d, openTime: src.openTime, closeTime: src.closeTime })) });
  }

  const sameHours = service.days.every((d) => d.openTime === template.openTime && d.closeTime === template.closeTime);

  return (
    <div className="rounded-xl border border-[var(--line)] p-3.5">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 shrink-0 text-[var(--teal-deep)]" aria-hidden />
        <Input
          aria-label="Nombre del turno"
          value={service.name}
          onChange={(e) => onChange({ ...service, name: e.target.value })}
          maxLength={40}
          className="h-9 font-semibold"
        />
        {onRemove && (
          <Button type="button" size="sm" variant="ghost" onClick={onRemove} aria-label={`Quitar turno ${service.name}`}>
            <Trash2 className="h-4 w-4" aria-hidden />
          </Button>
        )}
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1" role="group" aria-label={`Días de ${service.name}`}>
        {WEEK_ORDER.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={byDay.has(d)}
            aria-label={DAY_LABELS[d]}
            onClick={() => toggleDay(d)}
            className={cn(
              "h-9 min-w-0 rounded-lg border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
              byDay.has(d)
                ? "border-[var(--teal-deep)] bg-[var(--teal-deep)] text-white"
                : "border-[var(--line-strong)] text-[var(--muted)] hover:border-[var(--teal)]",
            )}
          >
            {DAY_SHORT[d]}
          </button>
        ))}
      </div>
      {service.days.length === 0 ? (
        <p className="mt-3 text-xs text-[var(--muted)]">Sin días: este turno no aceptará reservas.</p>
      ) : sameHours ? (
        <div className="mt-3 flex items-center gap-2 text-sm">
          <TimeInput label={`Apertura de ${service.name}`} value={template.openTime} onChange={(t) => onChange({ ...service, days: service.days.map((d) => ({ ...d, openTime: t })) })} />
          <span className="text-[var(--muted)]">a</span>
          <TimeInput label={`Cierre de ${service.name}`} value={template.closeTime} onChange={(t) => onChange({ ...service, days: service.days.map((d) => ({ ...d, closeTime: t })) })} />
          <details className="ml-auto text-xs">
            <summary className="cursor-pointer text-[var(--teal-deep)]">Por día</summary>
            <DayRows service={service} setTime={setTime} applyToAll={applyToAll} />
          </details>
        </div>
      ) : (
        <DayRows service={service} setTime={setTime} applyToAll={applyToAll} />
      )}
    </div>
  );
}

function DayRows({
  service,
  setTime,
  applyToAll,
}: {
  service: ServiceProposal;
  setTime: (day: number, key: "openTime" | "closeTime", value: string) => void;
  applyToAll: (day: number) => void;
}) {
  return (
    <ul className="mt-3 space-y-1.5">
      {service.days.map((d) => (
        <li key={d.dayOfWeek} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="w-10 text-xs font-semibold text-[var(--text)]">{DAY_SHORT[d.dayOfWeek]}</span>
          <TimeInput label={`Apertura ${DAY_LABELS[d.dayOfWeek]}`} value={d.openTime} onChange={(t) => setTime(d.dayOfWeek, "openTime", t)} />
          <span className="text-[var(--muted)]">a</span>
          <TimeInput label={`Cierre ${DAY_LABELS[d.dayOfWeek]}`} value={d.closeTime} onChange={(t) => setTime(d.dayOfWeek, "closeTime", t)} />
          <button type="button" className="text-xs text-[var(--teal-deep)] underline-offset-2 hover:underline" onClick={() => applyToAll(d.dayOfWeek)}>
            Copiar a todos
          </button>
        </li>
      ))}
    </ul>
  );
}

function TimeInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <input
      type="time"
      step={900}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2 text-sm text-[var(--ink)] focus-visible:border-[var(--teal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
    />
  );
}
