import Link from "next/link";
import { auth, isGoogleAuthEnabled, signOut } from "@/lib/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { FormAlert } from "@/components/auth/form-alert";
import { GoogleSignInButton } from "@/components/auth/google-button";
import { AcceptInvitationForm, InviteSignupForm } from "@/components/auth/invite-forms";
import { Button } from "@/components/ui/button";
import { findInvitationByToken, INVITATION_REASON_MESSAGES } from "@/domain/team/team-service";
import { findUserByEmail } from "@/domain/auth/session-user";
import { normalizeEmail } from "@/domain/auth/tokens";
import { GOOGLE_ERROR_MESSAGES, type GoogleSignInError } from "@/domain/auth/google-signin-messages";
import { ROLE_LABELS } from "@/domain/venue/permissions";

export const metadata = { title: "Invitación al equipo", referrer: "no-referrer" };

type Params = Promise<{ token: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { token } = await params;
  const errorParam = (await searchParams).error;
  const errorCode = Array.isArray(errorParam) ? errorParam[0] : errorParam;
  const errorText = errorCode
    ? (GOOGLE_ERROR_MESSAGES[errorCode as GoogleSignInError] ?? GOOGLE_ERROR_MESSAGES.default)
    : null;

  const lookup = await findInvitationByToken(token);
  if (!lookup.ok) {
    return (
      <AuthShell title="Invitación no disponible">
        <div className="space-y-4">
          <FormAlert tone="error">{INVITATION_REASON_MESSAGES[lookup.reason]}</FormAlert>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Ir a iniciar sesión</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  const inv = lookup.invitation;
  const invitePath = `/invite/${encodeURIComponent(token)}`;
  const session = await auth();
  const googleEnabled = isGoogleAuthEnabled();
  const subtitle = (
    <>
      Te han invitado a <strong className="text-[var(--ink)]">{inv.venueName}</strong> como{" "}
      <strong className="text-[var(--ink)]">{ROLE_LABELS[inv.role as keyof typeof ROLE_LABELS]}</strong>. La
      invitación es para <strong className="text-[var(--ink)]">{inv.email}</strong> y caduca el{" "}
      {inv.expiresAt.toLocaleDateString("es-ES", { day: "numeric", month: "long" })}.
    </>
  );

  // --- Con sesión abierta ---------------------------------------------------
  if (session?.user) {
    const sameEmail = normalizeEmail(session.user.email) === inv.email;
    if (sameEmail && session.user.accountType !== "DINER") {
      return (
        <AuthShell title="Únete al equipo" subtitle={subtitle}>
          {errorText && <FormAlert tone="error" className="mb-4">{errorText}</FormAlert>}
          <AcceptInvitationForm token={token} venueName={inv.venueName} />
        </AuthShell>
      );
    }
    return (
      <AuthShell title="Únete al equipo" subtitle={subtitle}>
        <div className="space-y-4">
          <FormAlert tone="error">
            {sameEmail
              ? GOOGLE_ERROR_MESSAGES.invite_diner
              : `Has iniciado sesión como ${session.user.email}. Cierra la sesión y entra con ${inv.email} para aceptarla.`}
          </FormAlert>
          {!sameEmail && (
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: invitePath });
              }}
            >
              <Button type="submit" variant="outline" className="w-full">
                Cerrar sesión y continuar
              </Button>
            </form>
          )}
        </div>
      </AuthShell>
    );
  }

  // --- Sin sesión -------------------------------------------------------------
  const existing = await findUserByEmail(inv.email);
  if (existing) {
    const loginHref = `/login?callbackUrl=${encodeURIComponent(invitePath)}&email=${encodeURIComponent(inv.email)}`;
    return (
      <AuthShell title="Únete al equipo" subtitle={subtitle}>
        <div className="space-y-4">
          {errorText && <FormAlert tone="error">{errorText}</FormAlert>}
          <p className="text-sm text-[var(--text)]">
            Ya tienes una cuenta con este email. Inicia sesión para aceptar la invitación.
          </p>
          <GoogleSignInButton
            zone="staff"
            enabled={googleEnabled}
            inviteToken={token}
            callbackUrl="/dashboard"
            divider="after"
          />
          <Button asChild className="w-full">
            <Link href={loginHref}>Entrar con email y contraseña</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Crea tu acceso"
      subtitle={subtitle}
      footer={
        <>
          ¿Ya tienes cuenta con otro email? Pide al propietario que invite a ese email.
        </>
      }
    >
      <div className="space-y-5">
        {errorText && <FormAlert tone="error">{errorText}</FormAlert>}
        <GoogleSignInButton
          zone="staff"
          enabled={googleEnabled}
          inviteToken={token}
          callbackUrl="/dashboard"
          label={`Continuar con Google (${inv.email})`}
        />
        <InviteSignupForm token={token} email={inv.email} />
      </div>
    </AuthShell>
  );
}
