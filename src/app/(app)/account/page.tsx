import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { AccountSecurity } from "@/components/auth/account-security";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AccountPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await auth();
  if (!session?.user) redirect("/account/login");
  const google = (await searchParams).google;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Hola, {session.user.name}</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-zinc-500">Puntos Yums</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{session.user.loyaltyPoints}</p>
            <Link href="/account/loyalty" className="text-sm text-zinc-600 hover:underline">
              Ver detalle
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-zinc-500">Reservas</CardTitle>
          </CardHeader>
          <CardContent>
            <Link href="/account/reservations" className="text-sm font-medium hover:underline">
              Ver historial →
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-zinc-500">Favoritos</CardTitle>
          </CardHeader>
          <CardContent>
            <Link href="/account/favorites" className="text-sm font-medium hover:underline">
              Mis locales favoritos →
            </Link>
          </CardContent>
        </Card>
      </div>
      <div id="seguridad" className="scroll-mt-6">
        <h2 className="mb-3 text-lg font-semibold">Acceso y seguridad</h2>
        <AccountSecurity
          userId={session.user.id}
          returnPath="/account"
          googleFlash={Array.isArray(google) ? google[0] : google}
        />
      </div>
    </div>
  );
}
