"use client";

import { useRouter } from "next/navigation";
import { Plus, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveAvailabilityRulesAction } from "@/app/actions/settings";
import { availabilityRulesSchema } from "@/domain/venue/booking-rules";
import type { AvailabilityRulesView } from "@/domain/venue/booking-rules-db";
import { Field, SaveBar, SettingsSection, Toggle, numOrNull, selectClass, useSettingsForm } from "./form-kit";

const ADVANCE_PRESETS = [
  { value: 0, label: "Sin mínimo" },
  { value: 30, label: "30 minutos" },
  { value: 60, label: "1 hora" },
  { value: 120, label: "2 horas" },
  { value: 240, label: "4 horas" },
  { value: 720, label: "12 horas" },
  { value: 1440, label: "24 horas" },
  { value: 2880, label: "48 horas" },
];

const DEFAULT_DURATIONS = [
  { minParty: "1", maxParty: "2", minutes: "90" },
  { minParty: "3", maxParty: "4", minutes: "105" },
  { minParty: "5", maxParty: "", minutes: "120" },
];

type DurationRow = { minParty: string; maxParty: string; minutes: string };

function toInput(v: ReturnType<typeof initialValues>) {
  return {
    capacityMode: v.capacityMode,
    totalCapacity: Number(v.totalCapacity),
    slotIntervalMinutes: Number(v.slotIntervalMinutes),
    bufferMinutes: Number(v.bufferMinutes),
    maxPartySize: Number(v.maxPartySize),
    maxOnlinePartySize: numOrNull(v.maxOnlinePartySize),
    minAdvanceMinutes: Number(v.minAdvanceMinutes),
    maxAdvanceDays: Number(v.maxAdvanceDays),
    walkInReservedCovers: Number(v.walkInReservedCovers || 0),
    waitlistEnabled: v.waitlistEnabled,
    durationRules: v.durationRules.map((r) => ({
      minParty: Number(r.minParty),
      maxParty: numOrNull(r.maxParty),
      minutes: Number(r.minutes),
    })),
    services: v.services.map((s) => ({
      serviceId: s.serviceId,
      maxCoversPerService: numOrNull(s.maxCoversPerService),
      maxCoversPerSlot: numOrNull(s.maxCoversPerSlot),
      maxReservationsPerSlot: numOrNull(s.maxReservationsPerSlot),
    })),
    walkInTableIds: v.walkInTableIds,
  };
}

function initialValues(rules: AvailabilityRulesView) {
  return {
    capacityMode: rules.capacityMode,
    totalCapacity: String(rules.totalCapacity),
    slotIntervalMinutes: String(rules.slotIntervalMinutes),
    bufferMinutes: String(rules.bufferMinutes),
    maxPartySize: String(rules.maxPartySize),
    maxOnlinePartySize: rules.maxOnlinePartySize ? String(rules.maxOnlinePartySize) : "",
    minAdvanceMinutes: String(rules.minAdvanceMinutes),
    maxAdvanceDays: String(rules.maxAdvanceDays),
    walkInReservedCovers: String(rules.walkInReservedCovers),
    waitlistEnabled: rules.waitlistEnabled,
    durationRules: rules.durationRules.map((r) => ({
      minParty: String(r.minParty),
      maxParty: r.maxParty ? String(r.maxParty) : "",
      minutes: String(r.minutes),
    })) as DurationRow[],
    services: rules.services.map((s) => ({
      serviceId: s.serviceId,
      maxCoversPerService: s.maxCoversPerService ? String(s.maxCoversPerService) : "",
      maxCoversPerSlot: s.maxCoversPerSlot ? String(s.maxCoversPerSlot) : "",
      maxReservationsPerSlot: s.maxReservationsPerSlot ? String(s.maxReservationsPerSlot) : "",
    })),
    walkInTableIds: rules.zones.flatMap((z) => z.tables.filter((t) => !t.onlineBookable).map((t) => t.id)),
  };
}

export function AvailabilityRulesForm({
  venueId,
  rules,
  readOnly,
}: {
  venueId: string;
  rules: AvailabilityRulesView;
  readOnly: boolean;
}) {
  const router = useRouter();
  const form = useSettingsForm(initialValues(rules));
  const v = form.values;
  const tableCount = rules.zones.reduce((n, z) => n + z.tables.length, 0);
  const advancePreset = ADVANCE_PRESETS.some((p) => String(p.value) === v.minAdvanceMinutes);

  function setRow(i: number, patch: Partial<DurationRow>) {
    form.set(
      "durationRules",
      v.durationRules.map((r, idx) => (idx === i ? { ...r, ...patch } : r)),
    );
  }

  function setService(id: string, key: "maxCoversPerService" | "maxCoversPerSlot" | "maxReservationsPerSlot", value: string) {
    form.set(
      "services",
      v.services.map((s) => (s.serviceId === id ? { ...s, [key]: value } : s)),
    );
  }

  function toggleTable(id: string, online: boolean) {
    const set = new Set(v.walkInTableIds);
    if (online) set.delete(id);
    else set.add(id);
    form.set("walkInTableIds", [...set]);
  }

  function onSave() {
    form.save(
      async (values) => {
        const result = await saveAvailabilityRulesAction(venueId, toInput(values));
        if (result.ok) router.refresh();
        return result;
      },
      (values) => {
        const parsed = availabilityRulesSchema.safeParse(toInput(values));
        return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Revisa los datos");
      },
    );
  }

  return (
    <div className="space-y-6">
      <fieldset disabled={readOnly} className="min-w-0 space-y-6">
        <SettingsSection title="Aforo del local" description="La capacidad física. Se aplica a todas las reservas, también a las del equipo.">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Cómo se controla el aforo" hint="Por mesas usa el plano de sala para asignar mesa automáticamente.">
              {(p) => (
                <select {...p} className={selectClass} value={v.capacityMode} onChange={(e) => form.set("capacityMode", e.target.value as "simple" | "tables")}>
                  <option value="simple">Por cubiertos (simple)</option>
                  <option value="tables">Por mesas</option>
                </select>
              )}
            </Field>
            <Field label="Aforo total (cubiertos)">
              {(p) => <Input {...p} type="number" min={1} value={v.totalCapacity} onChange={(e) => form.set("totalCapacity", e.target.value)} />}
            </Field>
            <Field label="Máx. comensales por reserva" hint="Para el equipo. Online puede ser menor (abajo).">
              {(p) => <Input {...p} type="number" min={1} max={50} value={v.maxPartySize} onChange={(e) => form.set("maxPartySize", e.target.value)} />}
            </Field>
            <Field label="Intervalo entre horas del local">
              {(p) => (
                <select {...p} className={selectClass} value={v.slotIntervalMinutes} onChange={(e) => form.set("slotIntervalMinutes", e.target.value)}>
                  {[10, 15, 20, 30, 45, 60].map((m) => (
                    <option key={m} value={m}>
                      Cada {m} min
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Margen entre reservas (min)" hint="Tiempo para recoger y montar la mesa.">
              {(p) => <Input {...p} type="number" min={0} max={120} value={v.bufferMinutes} onChange={(e) => form.set("bufferMinutes", e.target.value)} />}
            </Field>
          </div>
        </SettingsSection>

        <SettingsSection
          title="Aforo por turno y control de entradas"
          description="Limita cuántas personas entran a la vez para no saturar cocina. Vacío = sin límite. Solo afecta a las reservas online; el equipo puede seguir apuntando."
        >
          {v.services.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">Crea primero un servicio en Horarios y turnos.</p>
          ) : (
            <div className="relative overflow-x-auto rounded-xl border border-[var(--line)]">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-[var(--bg-2)] text-left text-xs text-[var(--muted)]">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Servicio</th>
                    <th scope="col" className="px-3 py-2 font-medium">Aforo del turno (cubiertos)</th>
                    <th scope="col" className="px-3 py-2 font-medium">Cubiertos por franja</th>
                    <th scope="col" className="px-3 py-2 font-medium">Reservas por franja</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.services.map((s) => {
                    const row = v.services.find((x) => x.serviceId === s.serviceId)!;
                    return (
                      <tr key={s.serviceId} className="border-t border-[var(--line)]">
                        <th scope="row" className="px-3 py-2 text-left font-medium text-[var(--ink)]">
                          <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color ?? "#0ea5e9" }} aria-hidden />
                          {s.name}
                        </th>
                        {(["maxCoversPerService", "maxCoversPerSlot", "maxReservationsPerSlot"] as const).map((key) => (
                          <td key={key} className="px-3 py-2">
                            <Input
                              type="number"
                              min={1}
                              className="h-9 w-28"
                              placeholder="Sin límite"
                              aria-label={`${s.name}: ${key === "maxCoversPerService" ? "aforo del turno" : key === "maxCoversPerSlot" ? "cubiertos por franja" : "reservas por franja"}`}
                              value={row[key]}
                              onChange={(e) => setService(s.serviceId, key, e.target.value)}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-[var(--muted)]">
            Ejemplo: «Cubiertos por franja = 12» con intervalo de 15 min significa que entre las 21:00 y las 21:15 no entran más de 12 personas online.
          </p>
        </SettingsSection>

        <SettingsSection
          title="Duración según tamaño del grupo"
          description="Los grupos grandes ocupan la mesa más tiempo. Si un tamaño no encaja en ningún tramo se usa la duración del servicio."
          actions={
            !readOnly && v.durationRules.length === 0 ? (
              <Button type="button" size="sm" variant="outline" onClick={() => form.set("durationRules", DEFAULT_DURATIONS)}>
                <Wand2 className="h-3.5 w-3.5" aria-hidden /> Usar 90 / 105 / 120 min
              </Button>
            ) : undefined
          }
        >
          {v.durationRules.length === 0 && <p className="text-sm text-[var(--muted)]">Sin tramos: todas las reservas duran lo que el servicio.</p>}
          <ul className="space-y-2">
            {v.durationRules.map((r, i) => (
              <li key={i} className="flex flex-wrap items-end gap-2 rounded-xl border border-[var(--line)] p-3">
                <Field label="De" className="w-20">
                  {(p) => <Input {...p} type="number" min={1} value={r.minParty} onChange={(e) => setRow(i, { minParty: e.target.value })} />}
                </Field>
                <Field label="A (vacío = o más)" className="w-36">
                  {(p) => <Input {...p} type="number" min={1} placeholder="o más" value={r.maxParty} onChange={(e) => setRow(i, { maxParty: e.target.value })} />}
                </Field>
                <span className="pb-3 text-sm text-[var(--muted)]">personas →</span>
                <Field label="Minutos" className="w-28">
                  {(p) => <Input {...p} type="number" min={15} step={5} value={r.minutes} onChange={(e) => setRow(i, { minutes: e.target.value })} />}
                </Field>
                {!readOnly && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="mb-1.5"
                    aria-label="Quitar tramo"
                    onClick={() => form.set("durationRules", v.durationRules.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && v.durationRules.length > 0 && v.durationRules.length < 10 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const last = v.durationRules[v.durationRules.length - 1];
                const start = last?.maxParty ? Number(last.maxParty) + 1 : 1;
                form.set("durationRules", [...v.durationRules, { minParty: String(start), maxParty: "", minutes: "120" }]);
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden /> Añadir tramo
            </Button>
          )}
        </SettingsSection>

        <SettingsSection title="Reglas de la reserva online" description="Solo para widget, marketplace y canales. El equipo puede saltárselas desde el panel.">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Antelación mínima" hint="Evita reservas de última hora que cocina no puede preparar.">
              {(p) => (
                <select
                  {...p}
                  className={selectClass}
                  value={advancePreset ? v.minAdvanceMinutes : "custom"}
                  onChange={(e) => form.set("minAdvanceMinutes", e.target.value === "custom" ? "180" : e.target.value)}
                >
                  {ADVANCE_PRESETS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                  <option value="custom">Otra (minutos)…</option>
                </select>
              )}
            </Field>
            {!advancePreset && (
              <Field label="Antelación mínima (minutos)">
                {(p) => <Input {...p} type="number" min={0} value={v.minAdvanceMinutes} onChange={(e) => form.set("minAdvanceMinutes", e.target.value)} />}
              </Field>
            )}
            <Field label="Antelación máxima (días)" hint="Hasta cuándo se puede reservar en el calendario.">
              {(p) => <Input {...p} type="number" min={1} max={730} value={v.maxAdvanceDays} onChange={(e) => form.set("maxAdvanceDays", e.target.value)} />}
            </Field>
            <Field label="Máx. comensales online" hint="Grupos mayores verán tu teléfono. Vacío = el máximo del local.">
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  min={1}
                  max={50}
                  placeholder={v.maxPartySize}
                  value={v.maxOnlinePartySize}
                  onChange={(e) => form.set("maxOnlinePartySize", e.target.value)}
                />
              )}
            </Field>
          </div>
          <Toggle
            label="Lista de espera"
            description="Si no hay hueco, el cliente puede apuntarse y le avisaréis si se libera una mesa."
            checked={v.waitlistEnabled}
            onChange={(val) => form.set("waitlistEnabled", val)}
            disabled={readOnly}
          />
        </SettingsSection>

        <SettingsSection
          title="Reservado para walk-in y teléfono"
          description="Guarda plazas que nunca se ofrecen online, para clientes que llegan sin reserva o llaman."
        >
          {v.capacityMode === "simple" ? (
            <Field label="Cubiertos que no se ofrecen online" hint={`Online se podrán reservar como máximo ${Math.max(0, Number(v.totalCapacity) - Number(v.walkInReservedCovers || 0))} cubiertos a la vez.`} className="max-w-xs">
              {(p) => (
                <Input {...p} type="number" min={0} value={v.walkInReservedCovers} onChange={(e) => form.set("walkInReservedCovers", e.target.value)} />
              )}
            </Field>
          ) : tableCount === 0 ? (
            <p className="text-sm text-[var(--muted)]">Aún no hay mesas. Créalas en el mapa de sala.</p>
          ) : (
            <div className="space-y-4">
              {rules.zones.map((zone) => (
                <div key={zone.id}>
                  <p className="mb-2 text-sm font-medium text-[var(--ink)]">{zone.name}</p>
                  <div className="flex flex-wrap gap-2">
                    {zone.tables.map((t) => {
                      const online = !v.walkInTableIds.includes(t.id);
                      return (
                        <label
                          key={t.id}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${online ? "border-[var(--line-strong)]" : "border-amber-300 bg-amber-50 text-amber-900"}`}
                        >
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[var(--teal-deep)]"
                            checked={online}
                            onChange={(e) => toggleTable(t.id, e.target.checked)}
                          />
                          {t.name} <span className="text-xs text-[var(--muted)]">({t.minCapacity}–{t.maxCapacity})</span>
                          <span className="text-xs">{online ? "online" : "solo walk-in"}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
              <p className="text-xs text-[var(--muted)]">Desmarca las mesas que quieres guardar para walk-in/teléfono.</p>
            </div>
          )}
        </SettingsSection>
      </fieldset>

      <SaveBar dirty={form.dirty} pending={form.pending} status={form.status} onSave={onSave} onReset={form.reset} readOnly={readOnly} />
    </div>
  );
}
