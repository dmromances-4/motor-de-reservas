"use client";

import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveProfileAction } from "@/app/actions/settings";
import {
  AVERAGE_TICKET_RANGES,
  AWARD_BADGES,
  CUISINE_TYPES,
  DRESS_CODES,
  ESTABLISHMENT_TYPES,
  IDEAL_FOR,
  MAX_SIGNATURE_DISHES,
  PREFERENCE_ACCESSIBILITY,
  PREFERENCE_DIETARY,
  PREFERENCE_EVENTS,
  PREFERENCE_FACILITIES,
  PREFERENCE_PAYMENTS,
  PREFERENCE_PETS_KIDS,
  VENUE_FEATURES,
  type TaxonomyOption,
} from "@/domain/venue/taxonomy";
import { Field, SaveBar, SettingsSection, Toggle, selectClass, textareaClass, useSettingsForm } from "./form-kit";
import { ImageThumb, ImageUploadButton } from "./image-upload";
import { cn } from "@/lib/utils";

const MAX_GALLERY = 12;

export type ProfileView = {
  name: string;
  phone: string;
  address: string;
  postalCode: string;
  city: string;
  neighborhood: string;
  description: string;
  coverImageUrl: string;
  galleryUrls: string[];
  menuUrl: string;
  websiteUrl: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  tripAdvisorUrl: string;
  theForkUrl: string;
  isListedOnMarketplace: boolean;
  agentChatEnabled: boolean;
  agentTableOptimizationEnabled: boolean;
  establishmentTypes: string[];
  cuisineTypes: string[];
  signatureDishes: string;
  averageTicketRange: string;
  hasDailyMenu: boolean;
  dailyMenuDescription: string;
  idealFor: string[];
  venueFeatures: string[];
  awardBadges: string[];
  michelinStars: string;
  fiftyBestRank: string;
  preferenceTags: string[];
  dressCode: string;
};

function Chips({
  options,
  selected,
  onChange,
  label,
}: {
  options: TaxonomyOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  label: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-[var(--ink)]">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? selected.filter((x) => x !== o.id) : [...selected, o.id])}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] disabled:cursor-not-allowed",
                on ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line-strong)] text-[var(--text)] hover:border-[var(--ink)]",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ProfileForm({
  venueId,
  slug,
  profile,
  gaps,
  readOnly,
}: {
  venueId: string;
  slug: string;
  profile: ProfileView;
  gaps: string[];
  readOnly: boolean;
}) {
  const router = useRouter();
  const form = useSettingsForm(profile);
  const v = form.values;
  const text = (key: keyof ProfileView) => ({
    value: v[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => form.set(key, e.target.value as never),
  });

  function onSave() {
    form.save(async (values) => {
      const result = await saveProfileAction(venueId, {
        ...values,
        signatureDishes: values.signatureDishes
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, MAX_SIGNATURE_DISHES),
        averageTicketRange: (values.averageTicketRange || null) as never,
        dressCode: (values.dressCode || null) as never,
        michelinStars: values.michelinStars ? Number(values.michelinStars) : null,
        fiftyBestRank: values.fiftyBestRank ? Number(values.fiftyBestRank) : null,
        neighborhood: values.neighborhood || undefined,
        dailyMenuDescription: values.dailyMenuDescription || undefined,
      });
      if (result.ok) router.refresh();
      return result;
    });
  }

  const preferenceGroups: Array<[string, TaxonomyOption[]]> = [
    ["Dietas e intolerancias", PREFERENCE_DIETARY],
    ["Accesibilidad", PREFERENCE_ACCESSIBILITY],
    ["Mascotas y niños", PREFERENCE_PETS_KIDS],
    ["Instalaciones", PREFERENCE_FACILITIES],
    ["Pagos", PREFERENCE_PAYMENTS],
    ["Eventos", PREFERENCE_EVENTS],
  ];

  return (
    <div className="space-y-6">
      <fieldset disabled={readOnly} className="min-w-0 space-y-6">
        <SettingsSection
          id="marketplace"
          title="Visibilidad"
          description="Tu ficha pública en el buscador de restaurantes."
          actions={
            <Button asChild size="sm" variant="outline">
              <a href={`/venues/${slug}`} target="_blank" rel="noreferrer">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Ver ficha
              </a>
            </Button>
          }
        >
          <Toggle
            label="Visible en el marketplace"
            description="Aparece en /explore y acepta reservas desde allí."
            checked={v.isListedOnMarketplace}
            onChange={(x) => form.set("isListedOnMarketplace", x)}
            disabled={readOnly}
          />
          {v.isListedOnMarketplace && gaps.length > 0 && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Para destacar en el marketplace completa: {gaps.join(", ")}.
            </p>
          )}
          <Toggle
            label="Asistente IA en el widget"
            description="Un chat que responde dudas y ayuda a reservar."
            checked={v.agentChatEnabled}
            onChange={(x) => form.set("agentChatEnabled", x)}
            disabled={readOnly}
          />
          <Toggle
            label="Optimización de mesas por IA"
            checked={v.agentTableOptimizationEnabled}
            onChange={(x) => form.set("agentTableOptimizationEnabled", x)}
            disabled={readOnly}
          />
        </SettingsSection>

        <SettingsSection id="datos" title="Datos del local">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre">{(p) => <Input {...p} required maxLength={80} {...text("name")} />}</Field>
            <Field label="Teléfono">{(p) => <Input {...p} type="tel" maxLength={30} {...text("phone")} />}</Field>
            <Field label="Dirección" className="sm:col-span-2">
              {(p) => <Input {...p} maxLength={200} autoComplete="street-address" {...text("address")} />}
            </Field>
            <Field label="Código postal">{(p) => <Input {...p} maxLength={10} {...text("postalCode")} />}</Field>
            <Field label="Ciudad">{(p) => <Input {...p} maxLength={80} {...text("city")} />}</Field>
            <Field label="Barrio / zona">{(p) => <Input {...p} maxLength={120} placeholder="Gràcia" {...text("neighborhood")} />}</Field>
          </div>
        </SettingsSection>

        <SettingsSection id="fotos" title="Descripción y fotos">
          <Field label="Descripción" hint={`${v.description.length}/1500 · Cuenta qué hace especial tu local.`}>
            {(p) => <textarea {...p} rows={5} maxLength={1500} className={textareaClass} {...text("description")} />}
          </Field>
          <div className="space-y-2">
            <p className="text-sm font-medium text-[var(--ink)]">Foto de portada</p>
            <div className="flex flex-wrap items-start gap-4">
              {v.coverImageUrl && <ImageThumb src={v.coverImageUrl} alt="Portada" onRemove={() => form.set("coverImageUrl", "")} disabled={readOnly} />}
              <ImageUploadButton venueId={venueId} disabled={readOnly} label={v.coverImageUrl ? "Cambiar portada" : "Subir portada"} onUploaded={([u]) => form.set("coverImageUrl", u)} />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-[var(--ink)]">
              Galería <span className="font-normal text-[var(--muted)]">({v.galleryUrls.length}/{MAX_GALLERY})</span>
            </p>
            <div className="flex flex-wrap gap-3">
              {v.galleryUrls.map((url, i) => (
                <ImageThumb
                  key={url}
                  src={url}
                  alt={`Foto ${i + 1}`}
                  disabled={readOnly}
                  onRemove={() => form.set("galleryUrls", v.galleryUrls.filter((u) => u !== url))}
                />
              ))}
            </div>
            {v.galleryUrls.length < MAX_GALLERY && (
              <ImageUploadButton
                venueId={venueId}
                multiple
                disabled={readOnly}
                label="Añadir fotos"
                onUploaded={(urls) => form.set("galleryUrls", [...v.galleryUrls, ...urls].slice(0, MAX_GALLERY))}
              />
            )}
          </div>
        </SettingsSection>

        <SettingsSection id="cocina" title="Cocina y tipo de local">
          <Chips label="Tipo de establecimiento" options={ESTABLISHMENT_TYPES} selected={v.establishmentTypes} onChange={(x) => form.set("establishmentTypes", x)} />
          <Chips label="Cocina" options={CUISINE_TYPES} selected={v.cuisineTypes} onChange={(x) => form.set("cuisineTypes", x)} />
          <Field label={`Platos estrella (máx. ${MAX_SIGNATURE_DISHES}, separados por comas)`}>
            {(p) => <Input {...p} placeholder="Arroz negro, croquetas de jamón" {...text("signatureDishes")} />}
          </Field>
        </SettingsSection>

        <SettingsSection id="precio" title="Precio">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ticket medio por persona">
              {(p) => (
                <select {...p} className={selectClass} value={v.averageTicketRange} onChange={(e) => form.set("averageTicketRange", e.target.value)}>
                  <option value="">Sin especificar</option>
                  {AVERAGE_TICKET_RANGES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <Toggle label="Menú del día / ofertas" checked={v.hasDailyMenu} onChange={(x) => form.set("hasDailyMenu", x)} disabled={readOnly} />
          {v.hasDailyMenu && (
            <Field label="Descripción de la oferta">{(p) => <Input {...p} maxLength={300} {...text("dailyMenuDescription")} />}</Field>
          )}
        </SettingsSection>

        <SettingsSection id="ambiente" title="Ambiente">
          <Chips label="Ideal para" options={IDEAL_FOR} selected={v.idealFor} onChange={(x) => form.set("idealFor", x)} />
          <Chips label="Características" options={VENUE_FEATURES} selected={v.venueFeatures} onChange={(x) => form.set("venueFeatures", x)} />
        </SettingsSection>

        <SettingsSection id="galardones" title="Galardones">
          <Chips label="Guías y premios" options={AWARD_BADGES} selected={v.awardBadges} onChange={(x) => form.set("awardBadges", x)} />
          <div className="grid gap-4 sm:grid-cols-2">
            {v.awardBadges.includes("MICHELIN") && (
              <Field label="Estrellas Michelin">{(p) => <Input {...p} type="number" min={1} max={3} {...text("michelinStars")} />}</Field>
            )}
            {v.awardBadges.includes("FIFTY_BEST") && (
              <Field label="Posición en 50 Best">{(p) => <Input {...p} type="number" min={1} max={100} {...text("fiftyBestRank")} />}</Field>
            )}
          </div>
        </SettingsSection>

        <SettingsSection id="enlaces" title="Carta, web y redes">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Carta (URL)">{(p) => <Input {...p} type="url" placeholder="https://…" {...text("menuUrl")} />}</Field>
            <Field label="Web">{(p) => <Input {...p} type="url" placeholder="https://…" {...text("websiteUrl")} />}</Field>
            <Field label="Instagram" hint="URL o @usuario">{(p) => <Input {...p} {...text("instagramUrl")} />}</Field>
            <Field label="Facebook">{(p) => <Input {...p} type="url" placeholder="https://facebook.com/…" {...text("facebookUrl")} />}</Field>
            <Field label="TikTok" hint="URL o @usuario">{(p) => <Input {...p} {...text("tiktokUrl")} />}</Field>
            <Field label="TripAdvisor">{(p) => <Input {...p} type="url" {...text("tripAdvisorUrl")} />}</Field>
            <Field label="TheFork">{(p) => <Input {...p} type="url" {...text("theForkUrl")} />}</Field>
          </div>
        </SettingsSection>

        <SettingsSection id="preferencias" title="Servicios y preferencias" description="Ayudan a los clientes a filtrar en el marketplace.">
          <Field label="Dress code" className="max-w-xs">
            {(p) => (
              <select {...p} className={selectClass} value={v.dressCode} onChange={(e) => form.set("dressCode", e.target.value)}>
                <option value="">Sin especificar</option>
                {DRESS_CODES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {preferenceGroups.map(([label, options]) => (
            <Chips
              key={label}
              label={label}
              options={options}
              selected={v.preferenceTags.filter((t) => options.some((o) => o.id === t))}
              onChange={(next) =>
                form.set("preferenceTags", [...v.preferenceTags.filter((t) => !options.some((o) => o.id === t)), ...next])
              }
            />
          ))}
        </SettingsSection>
      </fieldset>

      <SaveBar dirty={form.dirty} pending={form.pending} status={form.status} onSave={onSave} onReset={form.reset} readOnly={readOnly} />
    </div>
  );
}
