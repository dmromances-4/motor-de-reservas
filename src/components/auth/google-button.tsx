"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { getProviders } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { startGoogleSignIn } from "@/app/actions/auth";
import type { OAuthZone } from "@/domain/auth/oauth-intent";
import { cn } from "@/lib/utils";

export function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("h-[18px] w-[18px]", className)}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function SubmitButton({ label, pendingLabel, disabled }: { label: string; pendingLabel: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="inline-flex h-11 w-full items-center justify-center gap-3 rounded-full border border-[var(--line-strong)] bg-white px-5 text-sm font-semibold text-[#1f1f1f] shadow-sm transition-colors hover:bg-[#f8f9fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] focus-visible:ring-offset-2 disabled:opacity-60"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <GoogleLogo />}
      {pending ? pendingLabel : label}
    </button>
  );
}

/** Si no se pasa `enabled`, pregunta a Auth.js qué proveedores hay configurados. */
function useGoogleAvailable(enabled: boolean | undefined) {
  const [available, setAvailable] = useState<boolean>(enabled ?? false);
  useEffect(() => {
    if (enabled !== undefined) return;
    let cancelled = false;
    getProviders()
      .then((providers) => {
        if (!cancelled) setAvailable(Boolean(providers?.google));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return enabled ?? available;
}

/**
 * "Continuar con Google". No se muestra si faltan AUTH_GOOGLE_ID /
 * AUTH_GOOGLE_SECRET. `zone` decide el tipo de cuenta si el usuario es nuevo
 * (comensal → DINER, staff → STAFF sin local).
 */
export function GoogleSignInButton({
  zone,
  callbackUrl,
  inviteToken,
  enabled,
  label = "Continuar con Google",
  pendingLabel = "Conectando con Google…",
  separatorLabel = "o",
  divider = "after",
  legalAccepted,
  disabled,
}: {
  zone: OAuthZone;
  callbackUrl?: string;
  inviteToken?: string;
  /** Lo decide el servidor (isGoogleAuthEnabled). Si se omite, se consulta. */
  enabled?: boolean;
  label?: string;
  pendingLabel?: string;
  separatorLabel?: string;
  /** Dónde pintar el separador "o". */
  divider?: "before" | "after" | "none";
  /** Alta de restaurante: condiciones aceptadas (se guarda al crear la cuenta). */
  legalAccepted?: boolean;
  disabled?: boolean;
}) {
  const available = useGoogleAvailable(enabled);
  if (!available) return null;

  const separator = (
    <div className="flex items-center gap-3 text-xs uppercase tracking-[0.16em] text-[var(--muted-2)]" aria-hidden>
      <span className="h-px flex-1 bg-[var(--line)]" />{separatorLabel}<span className="h-px flex-1 bg-[var(--line)]" />
    </div>
  );

  return (
    <div className="space-y-4">
      {divider === "before" && separator}
      <form action={startGoogleSignIn.bind(null, { zone, callbackUrl, inviteToken, legalAccepted })}>
        <SubmitButton label={label} pendingLabel={pendingLabel} disabled={disabled} />
      </form>
      {divider === "after" && separator}
    </div>
  );
}
