"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordField } from "@/components/auth/password-field";
import { resetPasswordAction, type ResetState } from "@/app/actions/auth";
import { isPasswordAcceptable } from "@/domain/auth/password-policy";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPasswordAction, null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm.length > 0 && confirm !== password;

  if (state?.ok) {
    return (
      <div className="space-y-4">
        <FormAlert tone="success">
          Contraseña actualizada. Por seguridad hemos cerrado las sesiones abiertas en otros dispositivos.
        </FormAlert>
        <Button asChild className="w-full">
          <Link href={state.loginPath}>Iniciar sesión</Link>
        </Button>
      </div>
    );
  }

  if (state && !state.ok && state.invalidToken) {
    return (
      <div className="space-y-4">
        <FormAlert tone="error">{state.message}</FormAlert>
        <Button asChild variant="outline" className="w-full">
          <Link href="/forgot-password">Pedir un enlace nuevo</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && <FormAlert tone="error">{state.message}</FormAlert>}
      <input type="hidden" name="token" value={token} />
      <PasswordField
        name="password"
        label="Nueva contraseña"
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
        {pending ? "Guardando…" : "Guardar contraseña"}
      </Button>
    </form>
  );
}
