"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GoogleSignInButton } from "@/components/auth/google-button";
import { PasswordField } from "@/components/auth/password-field";
import { FormAlert } from "@/components/auth/form-alert";
import { isPasswordAcceptable } from "@/domain/auth/password-policy";

function AccountSignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const referralFromUrl = searchParams.get("ref") ?? "";
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const body = {
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
      referralCode: form.get("referralCode") || referralFromUrl || undefined,
    };

    const res = await fetch("/api/account/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(typeof data.error === "string" ? data.error : "Revisa los datos del formulario.");
      setLoading(false);
      return;
    }

    await signIn("credentials", {
      email: body.email,
      password: body.password,
      redirect: false,
    });
    setLoading(false);
    router.push("/account");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <GoogleSignInButton zone="diner" callbackUrl="/account" label="Registrarme con Google" />
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Nombre</Label>
          <Input id="name" name="name" autoComplete="name" required minLength={2} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <PasswordField
          name="password"
          label="Contraseña"
          autoComplete="new-password"
          withMeter
          value={password}
          onChange={setPassword}
        />
        <div className="space-y-1.5">
          <Label htmlFor="referralCode">Código de referido (opcional)</Label>
          <Input id="referralCode" name="referralCode" defaultValue={referralFromUrl} placeholder="REF-..." />
        </div>
        <Button className="w-full" disabled={loading || !isPasswordAcceptable(password)}>
          {loading ? "Creando cuenta…" : "Registrarse"}
        </Button>
      </form>
    </div>
  );
}

export default function AccountSignupPage() {
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>Crear cuenta de comensal</CardTitle>
      </CardHeader>
      <CardContent>
        <Suspense fallback={null}>
          <AccountSignupForm />
        </Suspense>
        <p className="mt-4 text-center text-sm text-zinc-500">
          ¿Ya tienes cuenta?{" "}
          <Link href="/account/login" className="font-medium text-zinc-900">
            Entrar
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
