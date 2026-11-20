"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export type StaffOption = { id: string; name: string };

/** Selector "Atendido por": asigna un miembro del equipo a la reserva. */
export function ServedBySelect({
  reservationId,
  servedById,
  staff,
  compact = false,
}: {
  reservationId: string;
  servedById: string | null;
  staff: StaffOption[];
  compact?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(servedById ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);

  async function onChange(next: string) {
    const previous = value;
    setValue(next);
    setError(false);
    const res = await fetch(`/api/reservations/${reservationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ servedById: next || null }),
    });
    if (!res.ok) {
      setValue(previous);
      setError(true);
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <label
      className={`flex items-center gap-2 text-sm ${compact ? "" : "flex-wrap"}`}
    >
      <span className="text-zinc-500">Atendido por</span>
      <select
        value={value}
        disabled={pending}
        onChange={(e) => void onChange(e.target.value)}
        className="h-8 rounded-md border border-zinc-300 bg-white px-2 text-sm"
      >
        <option value="">Sin asignar</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-red-600">No se pudo asignar</span>}
    </label>
  );
}
