"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleSignInButton } from "@/components/auth/google-button";
import { signupErrorMessage, type SignupStrings } from "@/content/signup";
import { localePath, type SiteLocale } from "@/lib/i18n/site";

/** Formulario de alta de restaurante (con contraseña o con Google). */
export function SignupForm({ lang, t }: { lang: SiteLocale; t: SignupStrings }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [acceptError, setAcceptError] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!accepted) {
      setAcceptError(true);
      return;
    }
    setLoading(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const payload = {
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
      venueName: form.get("venueName"),
      acceptLegal: accepted,
    };

    const res = await fetch("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { field?: string; code?: string };
      setError(signupErrorMessage(t, { status: res.status, ...data }));
      setLoading(false);
      return;
    }

    await signIn("credentials", {
      email: payload.email,
      password: payload.password,
      redirect: false,
    });

    // Cuenta y local creados: el asistente de alta guía el resto (Google, turnos, sala…).
    router.push("/onboarding");
    router.refresh();
  }

  const legalLink = "font-semibold text-[var(--ink)] underline underline-offset-2";

  return (
    <>
      <fieldset className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
        <legend className="sr-only">{t.terms}</legend>
        <label className="flex items-start gap-3 text-sm text-[var(--text)]">
          <input
            type="checkbox"
            name="acceptLegal"
            required
            checked={accepted}
            aria-invalid={acceptError && !accepted ? true : undefined}
            aria-describedby={acceptError && !accepted ? "accept-legal-error" : undefined}
            onChange={(e) => {
              setAccepted(e.target.checked);
              if (e.target.checked) setAcceptError(false);
            }}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--teal-deep)]"
          />
          <span>
            {t.acceptPrefix}{" "}
            <Link href={localePath(lang, "/condicions")} target="_blank" className={legalLink}>
              {t.terms}
            </Link>{" "}
            {t.and}{" "}
            <Link href={localePath(lang, "/encarregat-tractament")} target="_blank" className={legalLink}>
              {t.dpa}
            </Link>{" "}
            {t.acceptSuffix}
            <span aria-hidden className="text-red-600"> *</span>
          </span>
        </label>
        {acceptError && !accepted && (
          <p id="accept-legal-error" role="alert" className="mt-2 text-sm text-red-700">
            {t.errors.acceptLegal}
          </p>
        )}
        <p className="mt-3 text-xs text-[var(--muted)]">
          {t.privacyNote}{" "}
          <Link href={localePath(lang, "/privacidad")} target="_blank" className="underline underline-offset-2">
            {t.privacy}
          </Link>
          .
        </p>
      </fieldset>

      {/*
        Onboarding: "Continuar con Google" crea un usuario STAFF sin local y
        vuelve a /dashboard, que sin membresías redirige al asistente de alta
        (/onboarding). Lo decide resolveGoogleSignIn en
        src/domain/auth/google-signin.ts. La aceptación viaja en la intención
        firmada (legalAccepted) y se guarda al crear la cuenta.
      */}
      <div className="mt-5" onClickCapture={() => !accepted && setAcceptError(true)}>
        <GoogleSignInButton
          zone="staff"
          callbackUrl="/dashboard"
          label={t.google}
          pendingLabel={t.googleConnecting}
          separatorLabel={t.or}
          legalAccepted={accepted}
          disabled={!accepted}
        />
      </div>
      <form onSubmit={onSubmit} className="mt-4 space-y-4" noValidate={false}>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="name">{t.name}</Label>
          <Input id="name" name="name" autoComplete="name" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="venueName">{t.venueName}</Label>
          <Input id="venueName" name="venueName" autoComplete="organization" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">{t.email}</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t.password}</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            aria-describedby="password-hint"
          />
          <p id="password-hint" className="text-xs text-[var(--muted)]">
            {t.passwordHint}
          </p>
        </div>
        <Button className="w-full" disabled={loading}>
          {loading ? t.submitting : t.submit}
        </Button>
      </form>
    </>
  );
}
