"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createGuestAction, updateGuestAction } from "@/app/actions/guests";
import { Modal, TagChip, type TagOption } from "./modal";

export type EditableGuest = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  notes: string | null;
  allergies: string | null;
  marketingEmail: boolean;
  marketingSms: boolean;
  marketingWhatsapp: boolean;
  /** Solo etiquetas manuales (las automáticas no se editan aquí). */
  tagIds: string[];
  preferredLanguage?: string | null;
  /** "YYYY-MM-DD" */
  birthday?: string | null;
  anniversary?: string | null;
  isVip?: boolean;
};

export const LANGUAGE_LABELS: Record<string, string> = {
  es: "Español",
  ca: "Català",
  en: "English",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  pt: "Português",
};

export function GuestFormDialog({
  guest,
  tags,
  triggerLabel,
  triggerVariant = "default",
  triggerSize = "default",
}: {
  guest?: EditableGuest;
  tags: TagOption[];
  triggerLabel: string;
  triggerVariant?: "default" | "outline" | "ghost";
  triggerSize?: "default" | "sm";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string[]>(guest?.tagIds ?? []);
  const [pending, startTransition] = useTransition();

  function openDialog() {
    setSelected(guest?.tagIds ?? []);
    setError("");
    setOpen(true);
  }

  function toggleTag(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const str = (k: string) => String(form.get(k) ?? "");
    const input = {
      firstName: str("firstName"),
      lastName: str("lastName"),
      email: str("email"),
      phone: str("phone"),
      company: str("company"),
      notes: str("notes"),
      allergies: str("allergies"),
      preferredLanguage: (str("preferredLanguage") || null) as
        | "es" | "ca" | "en" | "fr" | "de" | "it" | "pt" | null,
      birthday: str("birthday") || null,
      anniversary: str("anniversary") || null,
      isVip: form.get("isVip") === "on",
      marketingEmail: form.get("marketingEmail") === "on",
      marketingSms: form.get("marketingSms") === "on",
      marketingWhatsapp: form.get("marketingWhatsapp") === "on",
      tagIds: selected,
    };
    startTransition(async () => {
      const res = guest
        ? await updateGuestAction(guest.id, input)
        : await createGuestAction(input);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button type="button" variant={triggerVariant} size={triggerSize} onClick={openDialog}>
        {triggerLabel}
      </Button>
      <Modal
        open={open}
        title={guest ? "Editar cliente" : "Añadir cliente"}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
          {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
          <div className="space-y-1">
            <Label htmlFor="g-firstName">Nombre *</Label>
            <Input id="g-firstName" name="firstName" required defaultValue={guest?.firstName ?? ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="g-lastName">Apellidos</Label>
            <Input id="g-lastName" name="lastName" defaultValue={guest?.lastName ?? ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="g-phone">Teléfono</Label>
            <Input id="g-phone" name="phone" type="tel" defaultValue={guest?.phone ?? ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="g-email">Email</Label>
            <Input id="g-email" name="email" type="email" defaultValue={guest?.email ?? ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="g-company">Empresa</Label>
            <Input id="g-company" name="company" defaultValue={guest?.company ?? ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="g-lang">Idioma</Label>
            <select
              id="g-lang"
              name="preferredLanguage"
              defaultValue={guest?.preferredLanguage ?? ""}
              className="block h-11 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm"
            >
              <option value="">Sin indicar</option>
              {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="g-birthday">Cumpleaños</Label>
            <Input id="g-birthday" name="birthday" type="date" defaultValue={guest?.birthday ?? ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="g-anniversary">Aniversario</Label>
            <Input id="g-anniversary" name="anniversary" type="date" defaultValue={guest?.anniversary ?? ""} />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="isVip" defaultChecked={guest?.isVip} />
            Marcar como VIP (además de la etiqueta VIP automática)
          </label>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="g-notes">Notas</Label>
            <textarea
              id="g-notes"
              name="notes"
              rows={2}
              defaultValue={guest?.notes ?? ""}
              className="w-full rounded-xl border border-[var(--line-strong)] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="g-allergies">Otras alergias (texto libre)</Label>
            <Input id="g-allergies" name="allergies" defaultValue={guest?.allergies ?? ""} />
          </div>

          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">Etiquetas manuales</legend>
            {tags.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                Aún no hay etiquetas. Créalas en «Gestionar etiquetas».
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {tags.map((t) => (
                  <label key={t.id} className="flex cursor-pointer items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      checked={selected.includes(t.id)}
                      onChange={() => toggleTag(t.id)}
                    />
                    <TagChip tag={t} />
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">
              Consentimiento de comunicaciones comerciales
            </legend>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="marketingEmail" defaultChecked={guest?.marketingEmail} />
                Email
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="marketingSms" defaultChecked={guest?.marketingSms} />
                SMS
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="marketingWhatsapp"
                  defaultChecked={guest?.marketingWhatsapp}
                />
                WhatsApp
              </label>
            </div>
            <p className="text-xs text-[var(--muted)]">
              Marca solo si el cliente lo ha aceptado. Se registra la fecha y el origen del cambio.
            </p>
          </fieldset>

          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
