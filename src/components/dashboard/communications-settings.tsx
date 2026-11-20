"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  EMAIL_TEMPLATE_DEFAULTS,
  SAMPLE_RESERVATION,
  TEMPLATE_TYPES,
  TEMPLATE_VARIABLES,
  type TemplateType,
} from "@/domain/communications/catalog";
import {
  buildTemplateVars,
  renderReservationEmail,
} from "@/domain/communications/render";
import type { CommunicationSettingsLike } from "@/domain/communications/rules";
import {
  saveCommunicationSettings,
  saveEmailTemplate,
} from "@/app/actions/communications";

type TemplateState = {
  type: TemplateType;
  enabled: boolean;
  subject: string | null;
  body: string | null;
  imageUrl: string | null;
};

type Props = {
  venue: {
    id: string;
    name: string;
    primaryColor: string;
    address: string | null;
    phone: string | null;
    timezone: string;
  };
  baseUrl: string;
  templates: { type: string; enabled: boolean; subject: string | null; body: string | null; imageUrl: string | null }[];
  settings: CommunicationSettingsLike;
};

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const MAX_BYTES = 2 * 1024 * 1024;

export function CommunicationsSettings({ venue, baseUrl, templates, settings }: Props) {
  const [items, setItems] = useState<Record<TemplateType, TemplateState>>(() => {
    const byType = new Map(templates.map((t) => [t.type, t]));
    return Object.fromEntries(
      TEMPLATE_TYPES.map((type) => {
        const t = byType.get(type);
        return [
          type,
          {
            type,
            enabled: t?.enabled ?? true,
            subject: t?.subject ?? null,
            body: t?.body ?? null,
            imageUrl: t?.imageUrl ?? null,
          },
        ];
      }),
    ) as Record<TemplateType, TemplateState>;
  });
  const [selected, setSelected] = useState<TemplateType>("CONFIRMATION");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [comms, setComms] = useState(settings);

  const current = items[selected];
  const def = EMAIL_TEMPLATE_DEFAULTS[selected];

  const preview = useMemo(() => {
    const exampleLink = `${baseUrl.replace(/\/$/, "")}/r/ejemplo`;
    const vars = buildTemplateVars({
      firstName: SAMPLE_RESERVATION.firstName,
      lastName: SAMPLE_RESERVATION.lastName,
      dateTime: SAMPLE_RESERVATION.dateTime,
      partySize: SAMPLE_RESERVATION.partySize,
      serviceName: SAMPLE_RESERVATION.serviceName,
      confirmationCode: SAMPLE_RESERVATION.confirmationCode,
      venue,
      timezone: venue.timezone,
      links: {
        manage: exampleLink,
        cancel: `${exampleLink}?accion=cancelar`,
        reconfirm: `${exampleLink}?accion=reconfirmar`,
      },
    });
    return renderReservationEmail({
      type: selected,
      template: current,
      vars,
      venue,
      baseUrl,
    });
  }, [baseUrl, current, selected, venue]);

  function patch(type: TemplateType, data: Partial<TemplateState>) {
    setItems((prev) => ({ ...prev, [type]: { ...prev[type], ...data } }));
  }

  async function persist(state: TemplateState, okText = "Correo guardado") {
    setBusy(true);
    setMessage(null);
    try {
      const result = await saveEmailTemplate({
        venueId: venue.id,
        type: state.type,
        enabled: state.enabled,
        subject: state.subject,
        body: state.body,
        imageUrl: state.imageUrl,
      });
      setMessage(result.ok ? { ok: true, text: okText } : { ok: false, text: result.error });
      return result.ok;
    } catch {
      setMessage({ ok: false, text: "Error al guardar" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function toggleEnabled(type: TemplateType) {
    const next = { ...items[type], enabled: !items[type].enabled };
    patch(type, { enabled: next.enabled });
    await persist(next, next.enabled ? "Correo activado" : "Correo desactivado");
  }

  async function onUpload(file: File) {
    if (file.size > MAX_BYTES) {
      setMessage({ ok: false, text: "La imagen supera el máximo de 2 MB." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const form = new FormData();
      form.set("venueId", venue.id);
      form.set("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: form });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setMessage({ ok: false, text: data.error ?? "No se pudo subir la imagen" });
        return;
      }
      patch(selected, { imageUrl: data.url });
      setMessage({ ok: true, text: "Imagen subida. Guarda el correo para aplicarla." });
    } catch {
      setMessage({ ok: false, text: "No se pudo subir la imagen" });
    } finally {
      setBusy(false);
    }
  }

  async function onSaveSettings() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await saveCommunicationSettings({ venueId: venue.id, ...comms });
      setMessage(
        result.ok ? { ok: true, text: "Ajustes guardados" } : { ok: false, text: result.error },
      );
    } catch {
      setMessage({ ok: false, text: "Error al guardar" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {message && (
        <p className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}

      <section className="space-y-4 rounded-lg border border-zinc-200 p-4">
        <h3 className="font-semibold">Validación y reconfirmación</h3>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={comms.requiresManualValidation}
            onChange={(e) => setComms({ ...comms, requiresManualValidation: e.target.checked })}
          />
          Validar a mano las reservas online (entran como pendientes y se envía «Reserva recibida»)
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="groupRequestMinPartySize">Solicitud de grupo a partir de (personas)</Label>
            <Input
              id="groupRequestMinPartySize"
              type="number"
              min={2}
              placeholder="Desactivado"
              value={comms.groupRequestMinPartySize ?? ""}
              onChange={(e) =>
                setComms({
                  ...comms,
                  groupRequestMinPartySize: e.target.value ? Number(e.target.value) : null,
                })
              }
            />
          </div>
          <div>
            <Label htmlFor="reconfirmationDaysBefore">Pedir reconfirmación (días antes)</Label>
            <Input
              id="reconfirmationDaysBefore"
              type="number"
              min={1}
              max={30}
              value={comms.reconfirmationDaysBefore}
              onChange={(e) =>
                setComms({ ...comms, reconfirmationDaysBefore: Number(e.target.value) || 1 })
              }
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={comms.reconfirmationEnabled}
            onChange={(e) => setComms({ ...comms, reconfirmationEnabled: e.target.checked })}
          />
          Enviar recordatorio de reconfirmación a las reservas confirmadas
        </label>
        <Button type="button" size="sm" onClick={onSaveSettings} disabled={busy}>
          Guardar ajustes
        </Button>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
          {TEMPLATE_TYPES.map((type) => {
            const item = items[type];
            const d = EMAIL_TEMPLATE_DEFAULTS[type];
            return (
              <li
                key={type}
                className={`flex items-start justify-between gap-3 p-3 ${
                  selected === type ? "bg-zinc-50" : ""
                }`}
              >
                <button
                  type="button"
                  className="text-left"
                  onClick={() => {
                    setSelected(type);
                    setEditing(false);
                  }}
                >
                  <span className="block text-sm font-medium">{d.label}</span>
                  <span className="block text-xs text-zinc-500">{d.description}</span>
                  {(item.subject || item.body || item.imageUrl) && (
                    <span className="mt-1 inline-block rounded bg-zinc-100 px-1.5 text-[11px] text-zinc-600">
                      Personalizado
                    </span>
                  )}
                </button>
                <label className="flex shrink-0 items-center gap-1 text-xs text-zinc-600">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    disabled={busy}
                    onChange={() => toggleEnabled(type)}
                    aria-label={`Activar ${d.label}`}
                  />
                  {item.enabled ? "Activo" : "Inactivo"}
                </label>
              </li>
            );
          })}
        </ul>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold">{def.label}</h3>
              {!current.enabled && (
                <p className="text-xs text-amber-700">Este correo está desactivado y no se envía.</p>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? "Cerrar edición" : "Editar"}
            </Button>
          </div>

          {editing && (
            <div className="space-y-3 rounded-lg border border-zinc-200 p-4">
              <div>
                <Label htmlFor="tpl-subject">Asunto</Label>
                <Input
                  id="tpl-subject"
                  value={current.subject ?? def.subject}
                  onChange={(e) => patch(selected, { subject: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="tpl-body">Texto</Label>
                <textarea
                  id="tpl-body"
                  rows={12}
                  className="w-full rounded-md border border-zinc-300 p-3 font-mono text-sm"
                  value={current.body ?? def.body}
                  onChange={(e) => patch(selected, { body: e.target.value })}
                />
                <p className="mt-1 text-xs text-zinc-500">
                  Línea en blanco = párrafo. <code>**negrita**</code>. Botón:{" "}
                  <code>[Texto](&#123;&#123;enlace_gestionar&#125;&#125;)</code>.
                </p>
                <details className="mt-1 text-xs text-zinc-600">
                  <summary className="cursor-pointer">Variables disponibles</summary>
                  <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                    {TEMPLATE_VARIABLES.map((v) => (
                      <li key={v.key}>
                        <code>{`{{${v.key}}}`}</code> — {v.description}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
              <div className="space-y-2">
                <Label htmlFor="tpl-image">Imagen (opcional, debajo del texto · máx. 2 MB)</Label>
                <input
                  id="tpl-image"
                  type="file"
                  accept={ACCEPT}
                  disabled={busy}
                  className="block text-sm"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void onUpload(file);
                    e.target.value = "";
                  }}
                />
                {current.imageUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => patch(selected, { imageUrl: null })}
                  >
                    Quitar imagen
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={busy} onClick={() => persist(current)}>
                  {busy ? "Guardando..." : "Guardar correo"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    const reset = { ...current, subject: null, body: null, imageUrl: null };
                    patch(selected, reset);
                    void persist(reset, "Texto por defecto restaurado");
                  }}
                >
                  Restaurar texto por defecto
                </Button>
              </div>
            </div>
          )}

          <div className="rounded-lg border border-zinc-200">
            <div className="border-b border-zinc-200 px-4 py-2 text-sm">
              <span className="text-zinc-500">Asunto:</span>{" "}
              <span className="font-medium">{preview.subject}</span>
            </div>
            <iframe
              title={`Vista previa: ${def.label}`}
              srcDoc={preview.html}
              sandbox=""
              className="h-[560px] w-full rounded-b-lg bg-white"
            />
          </div>
          <p className="text-xs text-zinc-500">
            Vista previa con una reserva de ejemplo ({SAMPLE_RESERVATION.firstName}{" "}
            {SAMPLE_RESERVATION.lastName}, {SAMPLE_RESERVATION.partySize} personas).
          </p>
        </div>
      </div>
    </div>
  );
}
