"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/auth/form-alert";
import { PasswordField } from "@/components/auth/password-field";
import { changePasswordAction, type FormState } from "@/app/actions/auth";
import { isPasswordAcceptable } from "@/domain/auth/password-policy";

/** Cambiar contraseña, o crearla si la cuenta solo usa Google. */
export function ChangePasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [current, setCurrent] = useState("");
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await changePasswordAction(prev, formData);
    if (result?.ok) {
      setPassword("");
      setConfirm("");
      setCurrent("");
    }
    return result;
  }, null);
  const mismatch = confirm.length > 0 && confirm !== password;


  return (
    <form action={action} className="max-w-md space-y-4">
      {state && <FormAlert tone={state.ok ? "success" : "error"}>{state.message}</FormAlert>}
      {hasPassword && (
        <PasswordField name="currentPassword" label="Contraseña actual" value={current} onChange={setCurrent} />
      )}
      <PasswordField
        name="newPassword"
        label={hasPassword ? "Nueva contraseña" : "Contraseña"}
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
      <Button
        disabled={pending || !isPasswordAcceptable(password) || password !== confirm || (hasPassword && !current)}
      >
        {pending ? "Guardando…" : hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
      </Button>
    </form>
  );
}
