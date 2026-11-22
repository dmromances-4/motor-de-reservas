import Link from "next/link";
import { isGoogleAuthEnabled } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Acceder como comensal" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function AccountLoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>Acceder como comensal</CardTitle>
      </CardHeader>
      <CardContent>
        <LoginForm
          zone="diner"
          googleEnabled={isGoogleAuthEnabled()}
          callbackUrl={first(params.callbackUrl) ?? "/account"}
          initialError={first(params.error) ?? first(params.code)}
          initialEmail={first(params.email)}
        />
        <p className="mt-4 text-center text-sm text-zinc-500">
          ¿No tienes cuenta?{" "}
          <Link href="/account/signup" className="font-medium text-zinc-900">
            Regístrate
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
