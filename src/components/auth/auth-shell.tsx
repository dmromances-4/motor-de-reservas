import Link from "next/link";
import { Wordmark } from "@/components/ui/wordmark";

/** Marco de las páginas de acceso del equipo (login, recuperar contraseña, invitaciones). */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="animate-rise w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-block">
            <Wordmark />
          </Link>
        </div>
        <div className="shadow-soft rounded-3xl border border-[var(--line)] bg-[var(--surface)] px-6 py-8 sm:px-8">
          <h1 className="font-display text-2xl font-semibold text-[var(--ink)]">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-5 text-center text-sm text-[var(--muted)]">{footer}</div>}
        </div>
      </div>
    </main>
  );
}
