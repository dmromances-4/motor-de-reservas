"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createVenueAction,
  type CreateVenueState,
} from "@/app/actions/venue";

export function CreateVenueForm() {
  const router = useRouter();
  const { update } = useSession();
  const [state, formAction, pending] = useActionState<CreateVenueState, FormData>(
    createVenueAction,
    null,
  );

  useEffect(() => {
    if (state?.ok) {
      // Sync the client session cache, then re-render server components.
      void update().finally(() => router.refresh());
    }
  }, [state, update, router]);

  return (
    <div className="mx-auto max-w-md">
      <div
        className="animate-rise shadow-soft rounded-3xl px-8 py-8"
        style={{
          backgroundColor: "var(--surface)",
          border: "1px solid var(--line)",
        }}
      >
        <p
          className="text-[0.65rem] font-semibold uppercase tracking-[0.24em]"
          style={{ color: "var(--teal-deep)" }}
        >
          Primeros pasos
        </p>
        <h2
          className="font-display mt-1.5 text-2xl font-semibold"
          style={{ color: "var(--ink)" }}
        >
          Crea tu local
        </h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Todavía no tienes ningún local asignado. Créalo para empezar a recibir
          reservas; podrás completar dirección, horarios y el resto de datos en
          Ajustes.
        </p>

        <form action={formAction} className="mt-6 space-y-4">
          {state && !state.ok && state.error && (
            <p className="text-sm text-red-600">{state.error}</p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="venueName">Nombre del local</Label>
            <Input id="venueName" name="venueName" minLength={2} required />
          </div>
          <Button className="w-full" disabled={pending || state?.ok}>
            {pending || state?.ok ? "Creando..." : "Crear local"}
          </Button>
        </form>
      </div>
    </div>
  );
}
