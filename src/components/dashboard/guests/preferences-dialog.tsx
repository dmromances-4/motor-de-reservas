"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updatePreferencesAction } from "@/app/actions/guest-crm";
import {
  ACCESSIBILITY,
  ALLERGENS,
  DIETS,
  INTOLERANCES,
  OCCASIONS,
  type GuestPreferences,
} from "@/domain/crm/preferences";
import { Modal } from "./modal";
import { cn } from "@/lib/utils";

type ListKey = "allergens" | "intolerances" | "diets" | "accessibility" | "occasions";

const GROUPS: { key: ListKey; title: string; options: Record<string, string>; danger?: boolean }[] = [
  { key: "allergens", title: "Alergias (14 alérgenos UE)", options: ALLERGENS, danger: true },
  { key: "intolerances", title: "Intolerancias", options: INTOLERANCES },
  { key: "diets", title: "Dieta", options: DIETS },
  { key: "accessibility", title: "Accesibilidad", options: ACCESSIBILITY },
  { key: "occasions", title: "Ocasiones habituales", options: OCCASIONS },
];

export function PreferencesDialog({
  guestId,
  initial,
  zones,
}: {
  guestId: string;
  initial: GuestPreferences;
  zones: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<GuestPreferences>(initial);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function toggle(key: ListKey, value: string) {
    setPrefs((p) => {
      const list = p[key] as string[];
      const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
      return { ...p, [key]: next } as GuestPreferences;
    });
  }

  function save() {
    setError("");
    startTransition(async () => {
      const res = await updatePreferencesAction(guestId, prefs);
      if (!res.ok) return setError(res.error);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => {
          setPrefs(initial);
          setError("");
          setOpen(true);
        }}
      >
        Editar preferencias
      </Button>
      <Modal open={open} title="Preferencias del cliente" onClose={() => setOpen(false)} wide>
        <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
          {GROUPS.map((g) => (
            <fieldset key={g.key}>
              <legend className="mb-2 text-sm font-semibold text-[var(--ink)]">{g.title}</legend>
              <div className="flex flex-wrap gap-2">
                {Object.entries(g.options).map(([value, label]) => {
                  const checked = (prefs[g.key] as string[]).includes(value);
                  return (
                    <label
                      key={value}
                      className={cn(
                        "cursor-pointer select-none rounded-full border px-3 py-1.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-[var(--teal)]",
                        checked
                          ? g.danger
                            ? "border-red-300 bg-red-50 text-red-800"
                            : "border-[var(--teal)] bg-[var(--teal-soft)] text-[var(--ink)]"
                          : "border-[var(--line-strong)] text-[var(--muted)] hover:border-[var(--ink)]",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() => toggle(g.key, value)}
                      />
                      {label}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-semibold text-[var(--ink)]">Mesa y sala</legend>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={prefs.highChair}
                onChange={(e) => setPrefs({ ...prefs, highChair: e.target.checked })}
              />
              Necesita trona
            </label>
            <div className="space-y-1">
              <label htmlFor="pref-zone" className="text-sm text-[var(--muted)]">
                Zona preferida
              </label>
              <Input
                id="pref-zone"
                list="pref-zones"
                value={prefs.preferredZone ?? ""}
                onChange={(e) => setPrefs({ ...prefs, preferredZone: e.target.value || null })}
                placeholder="Terraza, salón…"
                maxLength={80}
              />
              <datalist id="pref-zones">
                {zones.map((z) => (
                  <option key={z} value={z} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1">
              <label htmlFor="pref-table" className="text-sm text-[var(--muted)]">
                Mesa preferida
              </label>
              <Input
                id="pref-table"
                value={prefs.preferredTable ?? ""}
                onChange={(e) => setPrefs({ ...prefs, preferredTable: e.target.value || null })}
                placeholder="Mesa 4, junto a la ventana…"
                maxLength={80}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="pref-seating" className="text-sm text-[var(--muted)]">
                Notas de sala
              </label>
              <Input
                id="pref-seating"
                value={prefs.seatingNotes ?? ""}
                onChange={(e) => setPrefs({ ...prefs, seatingNotes: e.target.value || null })}
                placeholder="Lejos de la puerta, silla con brazos…"
                maxLength={300}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="pref-other" className="text-sm text-[var(--muted)]">
                Otras preferencias
              </label>
              <Input
                id="pref-other"
                value={prefs.otherNotes ?? ""}
                onChange={(e) => setPrefs({ ...prefs, otherNotes: e.target.value || null })}
                placeholder="Vino favorito, agua sin gas…"
                maxLength={500}
              />
            </div>
          </fieldset>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button type="button" onClick={save} disabled={pending}>
            {pending ? "Guardando…" : "Guardar preferencias"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
