import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata = { title: "Recuperar contraseña" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function ForgotPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const diner = first(params.zona) === "comensal";
  return (
    <AuthShell
      title="¿Has olvidado tu contraseña?"
      subtitle="Escribe el email de tu cuenta y te enviaremos un enlace para elegir una nueva. Caduca en 1 hora."
      footer={
        <Link href={diner ? "/account/login" : "/login"} className="font-semibold text-[var(--teal-deep)]">
          Volver a iniciar sesión
        </Link>
      }
    >
      <ForgotPasswordForm initialEmail={first(params.email)} />
    </AuthShell>
  );
}
