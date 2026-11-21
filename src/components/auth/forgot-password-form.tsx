"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormAlert } from "@/components/auth/form-alert";
import { requestPasswordResetAction, type FormState } from "@/app/actions/auth";

export function ForgotPasswordForm({ initialEmail }: { initialEmail?: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordResetAction, null);

  if (state?.ok) {
    return <FormAlert tone="success">{state.message}</FormAlert>;
  }

  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && <FormAlert tone="error">{state.message}</FormAlert>}
      <div className="space-y-1.5">
        <Label htmlFor="email">Email de tu cuenta</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={initialEmail ?? ""}
        />
      </div>
      <Button className="w-full" disabled={pending}>
        {pending ? "Enviando…" : "Enviar enlace"}
      </Button>
    </form>
  );
}
