"use client";

import { useActionState } from "react";
import { Loader2, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  resendVerificationEmailAction,
  type ResendVerificationState,
} from "@/app/actions/auth";

/**
 * Aviso de email sin confirmar (panel y área de cliente) con el botón
 * «Reenviar email». En el panel, además, explica qué queda bloqueado.
 */
export function EmailVerificationBanner({
  email,
  blockedActions,
}: {
  email: string;
  /** Texto de lo que queda bloqueado hasta confirmar (solo panel). */
  blockedActions?: string;
}) {
  const [state, action, pending] = useActionState<ResendVerificationState, FormData>(
    resendVerificationEmailAction,
    null,
  );

  return (
    <section
      aria-labelledby="email-verify-title"
      className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 sm:px-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5">
          <MailWarning className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div className="min-w-0 text-sm">
            <p id="email-verify-title" className="font-semibold">
              Confirma tu email
            </p>
            <p className="mt-0.5 break-words">
              Te enviamos un enlace a <strong className="break-all">{email}</strong>.{" "}
              {blockedActions ?? "Confírmalo para asegurar tu cuenta."}
            </p>
          </div>
        </div>
        <form action={action} className="shrink-0">
          <Button type="submit" variant="outline" size="sm" disabled={pending} className="w-full sm:w-auto">
            {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            Reenviar email
          </Button>
        </form>
      </div>
      <p
        role="status"
        aria-live="polite"
        className={state ? `mt-2 text-sm ${state.ok ? "text-emerald-800" : "text-red-700"}` : "sr-only"}
      >
        {state?.message ?? ""}
      </p>
    </section>
  );
}
