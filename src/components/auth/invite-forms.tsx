"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordField } from "@/components/auth/password-field";
import {
  acceptInvitationAction,
  acceptInvitationWithPasswordAction,
  type TeamActionState,
} from "@/app/actions/team";
import { isPasswordAcceptable } from "@/domain/auth/password-policy";

/** Usuario con sesión y email correcto: un botón para unirse. */
export function AcceptInvitationForm({ token, venueName }: { token: string; venueName: string }) {
  const [state, action, pending] = useActionState<TeamActionState, FormData>(acceptInvitationAction, null);
  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && <FormAlert tone="error">{state.message}</FormAlert>}
      <input type="hidden" name="token" value={token} />
      <Button className="w-full" disabled={pending}>
        {pending ? "Uniéndote…" : `Unirme a ${venueName}`}
      </Button>
    </form>
  );
}

/** Persona sin cuenta: crea su acceso con contraseña. */
export function InviteSignupForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState<TeamActionState, FormData>(
    acceptInvitationWithPasswordAction,
    null,
  );
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm.length > 0 && confirm !== password;

  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && <FormAlert tone="error">{state.message}</FormAlert>}
      <input type="hidden" name="token" value={token} />
      <div className="space-y-1.5">
        <Label htmlFor="invite-email">Email</Label>
        <Input id="invite-email" type="email" value={email} readOnly disabled autoComplete="username" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="invite-name">Tu nombre</Label>
        <Input id="invite-name" name="name" autoComplete="name" required minLength={2} maxLength={100} />
      </div>
      <PasswordField
        name="password"
        label="Contraseña"
        autoComplete="new-password"
        withMeter
        value={password}
        onChange={setPassword}
      />
      <div className="space-y-1">
        <PasswordField
          name="confirm"
          label="Repite la contraseña"
          autoComplete="new-password"
          value={confirm}
          onChange={setConfirm}
        />
        {mismatch && <p className="text-xs text-red-700">Las contraseñas no coinciden.</p>}
      </div>
      <Button className="w-full" disabled={pending || !isPasswordAcceptable(password) || password !== confirm}>
        {pending ? "Creando tu acceso…" : "Crear cuenta y unirme"}
      </Button>
    </form>
  );
}
