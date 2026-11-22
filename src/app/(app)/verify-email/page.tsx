import Link from "next/link";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { clientIpFromHeaders } from "@/lib/security-log";
import { AuthShell } from "@/components/auth/auth-shell";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { verifyEmailWithToken } from "@/domain/auth/email-verification";

export const metadata = { title: "Confirmar email", referrer: "no-referrer" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Destino del enlace de verificación que se envía en el alta con contraseña. */
export default async function VerifyEmailPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).token;
  const token = Array.isArray(raw) ? raw[0] : raw;
  const [result, session] = await Promise.all([
    verifyEmailWithToken({ token, ip: clientIpFromHeaders(await headers()) }),
    auth(),
  ]);
  const loggedIn = Boolean(session?.user);

  if (!result.ok) {
    const isDiner = session?.user?.accountType === "DINER";
    return (
      <AuthShell title="Enlace no válido">
        <div className="space-y-4">
          <FormAlert tone="error">
            {result.error === "RATE_LIMITED"
              ? "Demasiados intentos seguidos. Espera unos minutos y vuelve a abrir el enlace."
              : "Este enlace para confirmar tu email no es válido, ya se ha usado o ha caducado (dura 24 horas)."}
          </FormAlert>
          <p className="text-sm text-[var(--muted)]">
            {loggedIn
              ? "Puedes pedir uno nuevo con el botón «Reenviar email» del aviso de tu cuenta."
              : "Inicia sesión y pulsa «Reenviar email» en el aviso para recibir uno nuevo."}
          </p>
          <Button asChild className="w-full">
            {loggedIn ? (
              <Link href={isDiner ? "/account" : "/dashboard"}>Ir a mi cuenta</Link>
            ) : (
              <Link href="/login">Iniciar sesión</Link>
            )}
          </Button>
        </div>
      </AuthShell>
    );
  }

  const isDiner = result.accountType === "DINER";
  const target = loggedIn ? (isDiner ? "/account" : "/dashboard") : isDiner ? "/account/login" : "/login";
  return (
    <AuthShell title="Email confirmado">
      <div className="space-y-4">
        <FormAlert tone="success">
          {result.alreadyVerified
            ? "Tu email ya estaba confirmado. No tienes que hacer nada más."
            : "¡Listo! Hemos confirmado tu email."}
        </FormAlert>
        {!isDiner && (
          <p className="text-sm text-[var(--muted)]">
            Ya puedes invitar a tu equipo y lanzar campañas desde el panel.
          </p>
        )}
        <Button asChild className="w-full">
          <Link href={target}>{loggedIn ? (isDiner ? "Ir a mi cuenta" : "Ir al panel") : "Iniciar sesión"}</Link>
        </Button>
      </div>
    </AuthShell>
  );
}
