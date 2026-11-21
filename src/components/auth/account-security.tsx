import { isGoogleAuthEnabled } from "@/lib/auth";
import { getAccountSecurity } from "@/domain/auth/account-service";
import { googleLinkMessage } from "@/components/auth/auth-messages";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { GoogleLinkCard } from "@/components/auth/google-link-card";

/**
 * Bloque "Acceso y seguridad" de la cuenta (staff en /dashboard/account,
 * comensal en /account): contraseña e inicio de sesión con Google.
 */
export async function AccountSecurity({
  userId,
  returnPath,
  googleFlash,
}: {
  userId: string;
  returnPath: string;
  googleFlash?: string | null;
}) {
  const security = await getAccountSecurity(userId);
  if (!security) return null;

  const box = "rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6";

  return (
    <div className="space-y-6">
      <section aria-labelledby="sec-google" className={box}>
        <h2 id="sec-google" className="font-display text-base font-semibold text-[var(--ink)]">
          Inicio de sesión con Google
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Vincula la cuenta de Google de {security.email} para entrar sin contraseña.
        </p>
        <div className="mt-4">
          <GoogleLinkCard
            enabled={isGoogleAuthEnabled()}
            google={
              security.google
                ? { email: security.google.email, linkedAt: security.google.linkedAt.toISOString() }
                : null
            }
            hasPassword={security.hasPassword}
            returnPath={returnPath}
            flash={googleLinkMessage(googleFlash)}
          />
        </div>
      </section>
      <section aria-labelledby="sec-password" className={box}>
        <h2 id="sec-password" className="font-display text-base font-semibold text-[var(--ink)]">
          {security.hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {security.hasPassword
            ? "Al cambiarla se cerrarán tus sesiones en otros dispositivos."
            : "Ahora entras solo con Google. Añade una contraseña para poder entrar también con tu email."}
        </p>
        <div className="mt-4">
          <ChangePasswordForm hasPassword={security.hasPassword} />
        </div>
      </section>
    </div>
  );
}
