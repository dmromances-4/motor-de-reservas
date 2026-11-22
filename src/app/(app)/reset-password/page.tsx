import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { FormAlert } from "@/components/auth/form-alert";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Button } from "@/components/ui/button";
import { inspectResetToken } from "@/domain/auth/password-reset";

export const metadata = { title: "Nueva contraseña", referrer: "no-referrer" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).token;
  const token = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const state = await inspectResetToken(token);

  if (!state.valid) {
    return (
      <AuthShell title="Enlace no válido">
        <div className="space-y-4">
          <FormAlert tone="error">
            Este enlace para restablecer la contraseña no es válido, ya se ha usado o ha caducado (dura 1 hora).
          </FormAlert>
          <Button asChild className="w-full">
            <Link href="/forgot-password">Pedir un enlace nuevo</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Elige una nueva contraseña" subtitle="Al guardarla se cerrarán tus sesiones abiertas en otros dispositivos.">
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
