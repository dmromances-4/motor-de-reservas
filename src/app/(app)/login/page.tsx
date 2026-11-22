import Link from "next/link";
import { isGoogleAuthEnabled } from "@/lib/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Iniciar sesión" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <AuthShell
      title="Iniciar sesión"
      subtitle="Accede a tu panel de operaciones."
      footer={
        <>
          ¿No tienes cuenta?{" "}
          <Link href="/signup" className="font-semibold text-[var(--teal-deep)]">
            Regístrate
          </Link>
          <span className="mx-2" aria-hidden>·</span>
          <Link href="/account/login" className="font-semibold text-[var(--teal-deep)]">
            Soy comensal
          </Link>
        </>
      }
    >
      <LoginForm
        zone="staff"
        googleEnabled={isGoogleAuthEnabled()}
        callbackUrl={first(params.callbackUrl)}
        initialError={first(params.error) ?? first(params.code)}
        initialEmail={first(params.email)}
      />
    </AuthShell>
  );
}
