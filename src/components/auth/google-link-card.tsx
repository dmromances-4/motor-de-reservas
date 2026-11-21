"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/auth/form-alert";
import { GoogleLogo } from "@/components/auth/google-button";
import { linkGoogleAction, unlinkGoogleAction, type FormState } from "@/app/actions/auth";

function LinkButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" disabled={pending}>
      {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <GoogleLogo />}
      Vincular cuenta de Google
    </Button>
  );
}

/** Estado y gestión del inicio de sesión con Google desde la cuenta. */
export function GoogleLinkCard({
  enabled,
  google,
  hasPassword,
  returnPath,
  flash,
}: {
  enabled: boolean;
  google: { email: string | null; linkedAt: string } | null;
  hasPassword: boolean;
  returnPath: string;
  flash: { ok: boolean; text: string } | null;
}) {
  const [state, unlink, unlinking] = useActionState<FormState, FormData>(unlinkGoogleAction, null);
  const linked = google !== null && !state?.ok;

  return (
    <div className="space-y-4">
      {flash && !state && <FormAlert tone={flash.ok ? "success" : "error"}>{flash.text}</FormAlert>}
      {state && <FormAlert tone={state.ok ? "success" : "error"}>{state.message}</FormAlert>}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <GoogleLogo />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--ink)]">
              {linked ? "Google vinculado" : "Google no vinculado"}
            </p>
            <p className="truncate text-xs text-[var(--muted)]">
              {linked && google
                ? `${google.email ?? "Cuenta de Google"} · desde ${new Date(google.linkedAt).toLocaleDateString("es-ES")}`
                : enabled
                  ? "Entra con un clic usando tu cuenta de Google."
                  : "El inicio de sesión con Google no está disponible en este momento."}
            </p>
          </div>
        </div>
        {linked ? (
          <form action={unlink}>
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              disabled={unlinking || !hasPassword}
              title={hasPassword ? undefined : "Crea una contraseña antes de desvincular Google"}
            >
              {unlinking ? "Desvinculando…" : "Desvincular"}
            </Button>
          </form>
        ) : (
          enabled && (
            <form action={linkGoogleAction.bind(null, returnPath)}>
              <LinkButton />
            </form>
          )
        )}
      </div>
      {linked && !hasPassword && (
        <p className="text-xs text-[var(--muted)]">
          Tu cuenta solo usa Google. Crea una contraseña si quieres poder desvincularlo o entrar sin Google.
        </p>
      )}
    </div>
  );
}
