"use client";

import { useActionState } from "react";
import { Loader2, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createVenueForClientAction, openVenueWizardAction, type AdminCreateState } from "@/app/actions/onboarding";

export function CreateClientVenueForm() {
  const [state, formAction, pending] = useActionState<AdminCreateState, FormData>(createVenueForClientAction, null);

  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <Store className="mt-0.5 h-5 w-5 text-[var(--teal-deep)]" aria-hidden />
        <div>
          <h3 className="font-display text-base font-semibold text-[var(--ink)]">Crear un local para un cliente</h3>
          <p className="text-sm text-[var(--muted)]">
            Si indicas su email le enviamos una invitación de propietario (válida 7 días). Al aceptarla verá el local y el
            asistente donde lo dejaste.
          </p>
        </div>
      </div>
      <form action={formAction} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="admin-venue-name">Nombre del restaurante</Label>
          <Input id="admin-venue-name" name="venueName" required minLength={2} maxLength={80} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-owner-email">Email del cliente (opcional)</Label>
          <Input id="admin-owner-email" name="ownerEmail" type="email" autoComplete="off" />
        </div>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Crear local
        </Button>
      </form>
      {state && !state.ok && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <div role="status" className="mt-4 flex flex-col gap-3 rounded-xl bg-[var(--teal-soft)] px-4 py-3 text-sm text-[var(--ink)] sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1">
            <strong>{state.venueName}</strong> creado.{" "}
            {state.invited
              ? state.inviteError
                ? `No se pudo invitar a ${state.invited}: ${state.inviteError}`
                : state.emailSent
                  ? `Invitación enviada a ${state.invited}.`
                  : `Invitación creada para ${state.invited} (el correo no se ha enviado: revisa la configuración de email; puedes reenviarla desde Ajustes > Equipo).`
              : "Sin propietario: invítalo cuando quieras desde Ajustes > Equipo."}
          </p>
          <form action={openVenueWizardAction.bind(null, state.venueId)}>
            <Button type="submit" size="sm">
              Configurar con el asistente
            </Button>
          </form>
        </div>
      )}
    </section>
  );
}
