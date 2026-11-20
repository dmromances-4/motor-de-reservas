"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  STATUS_ACTION_LABELS,
  allowedTransitions,
  type ReservationStatusValue,
} from "@/domain/reservations/status";

const DESTRUCTIVE: ReadonlySet<ReservationStatusValue> = new Set(["CANCELLED"]);
const SECONDARY: ReadonlySet<ReservationStatusValue> = new Set([
  "NO_SHOW",
  "LATE",
  "PENDING",
  "COMPLETED",
]);

const ERRORS: Record<string, string> = {
  INVALID_TRANSITION: "Cambio de estado no permitido",
  SLOT_UNAVAILABLE: "No hay disponibilidad",
};

/** Acciones rápidas de cambio de estado: solo las transiciones válidas. */
export function ReservationActions({
  reservationId,
  currentStatus,
  onChanged,
}: {
  reservationId: string;
  currentStatus: string;
  /** Se llama tras un cambio correcto (p. ej. recargar el mapa en vivo). */
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  async function updateStatus(status: ReservationStatusValue) {
    setError("");
    const res = await fetch(`/api/reservations/${reservationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: unknown };
      const code = typeof body.error === "string" ? body.error : "";
      setError(ERRORS[code] ?? "No se pudo cambiar el estado");
      return;
    }
    onChanged?.();
    startTransition(() => router.refresh());
  }

  const targets = allowedTransitions(currentStatus);
  if (targets.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {targets.map((to) => (
        <Button
          key={to}
          size="sm"
          disabled={pending}
          variant={
            DESTRUCTIVE.has(to)
              ? "destructive"
              : SECONDARY.has(to)
                ? "outline"
                : "default"
          }
          onClick={() => void updateStatus(to)}
        >
          {STATUS_ACTION_LABELS[to]}
        </Button>
      ))}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
