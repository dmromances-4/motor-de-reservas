import Link from "next/link";
import { Wordmark } from "@/components/ui/wordmark";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { getEmailVerificationState } from "@/domain/auth/email-verification";
import { EmailVerificationBanner } from "@/components/auth/email-verification-banner";

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (
    session?.user?.accountType &&
    session.user.accountType !== "DINER"
  ) {
    redirect("/dashboard");
  }
  const verification = session?.user ? await getEmailVerificationState(session.user.id) : null;

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4">
          <Link href="/explore" aria-label="Taula Plena · Explora restaurantes">
            <Wordmark />
          </Link>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <Link href="/explore">Explorar</Link>
            {session?.user ? (
              <>
                <Link href="/account">Mi cuenta</Link>
                <Link href="/account/reservations">Reservas</Link>
                <Link href="/account/favorites">Favoritos</Link>
                <Link href="/account/loyalty">Puntos</Link>
                <form
                  action={async () => {
                    "use server";
                    const { signOut } = await import("@/lib/auth");
                    await signOut({ redirectTo: "/explore" });
                  }}
                >
                  <Button variant="ghost" size="sm" type="submit">
                    Salir
                  </Button>
                </form>
              </>
            ) : (
              <>
                <Link href="/account/login">Entrar</Link>
                <Button asChild size="sm">
                  <Link href="/account/signup">Registrarse</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        {verification && !verification.verified && <EmailVerificationBanner email={verification.email} />}
        {children}
      </main>
    </div>
  );
}
