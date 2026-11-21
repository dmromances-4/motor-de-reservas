"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSession, signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleSignInButton } from "@/components/auth/google-button";
import { PasswordField } from "@/components/auth/password-field";
import { FormAlert } from "@/components/auth/form-alert";
import { authErrorMessage } from "@/components/auth/auth-messages";
import type { OAuthZone } from "@/domain/auth/oauth-intent";

function safePath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  return value;
}

/** Formulario de login (email + contraseña y "Continuar con Google"). */
export function LoginForm({
  zone,
  googleEnabled,
  callbackUrl,
  initialError,
  initialEmail,
}: {
  zone: OAuthZone;
  googleEnabled: boolean;
  callbackUrl?: string | null;
  initialError?: string | null;
  initialEmail?: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(authErrorMessage(initialError));
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState(initialEmail ?? "");
  const target = safePath(callbackUrl);
  const forgotHref = `/forgot-password?zona=${zone === "diner" ? "comensal" : "equipo"}${
    email ? `&email=${encodeURIComponent(email)}` : ""
  }`;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const result = await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      redirect: false,
    });
    if (result?.error) {
      setLoading(false);
      setError(authErrorMessage(result.code === "rate_limited" ? "rate_limited" : "CredentialsSignin"));
      return;
    }
    const session = await getSession();
    const isDiner = session?.user?.accountType === "DINER";
    const fallback = isDiner ? "/account" : "/dashboard";
    // No mandar a un comensal al panel (ni al revés) aunque venga en callbackUrl.
    const destination =
      target && (isDiner ? !target.startsWith("/dashboard") : !target.startsWith("/account"))
        ? target
        : fallback;
    router.push(destination);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <GoogleSignInButton zone={zone} callbackUrl={target ?? undefined} enabled={googleEnabled} />
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <PasswordField name="password" label="Contraseña" />
          <div className="text-right">
            <Link href={forgotHref} className="text-sm font-medium text-[var(--teal-deep)] hover:underline">
              ¿Has olvidado tu contraseña?
            </Link>
          </div>
        </div>
        <Button className="w-full" disabled={loading}>
          {loading ? "Entrando…" : "Entrar"}
        </Button>
      </form>
    </div>
  );
}
