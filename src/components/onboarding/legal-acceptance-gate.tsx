import Link from "next/link";
import { Wordmark } from "@/components/ui/wordmark";
import { Button } from "@/components/ui/button";
import { acceptLegalAction } from "@/app/actions/legal";

/**
 * Paso previo del asistente para quien creó la cuenta sin pasar por la casilla
 * de /signup (p. ej. con Google desde /login) o tiene aceptada una versión
 * anterior de los textos.
 */
export function LegalAcceptanceGate({ missing }: { missing: boolean }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-8 text-center">
          <Wordmark />
        </div>
        <form
          action={acceptLegalAction}
          className="shadow-soft space-y-5 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8"
        >
          <h1 className="font-display text-2xl font-semibold text-[var(--ink)]">Antes de empezar</h1>
          <p className="text-sm text-[var(--muted)]">
            Para dar de alta tu restaurante necesitamos que aceptes las condiciones del servicio y el contrato de
            encargo del tratamiento: el restaurante es el responsable de los datos de sus clientes y Taula Plena los
            trata por su cuenta.
          </p>
          <label className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 text-sm text-[var(--text)]">
            <input type="checkbox" name="acceptLegal" required className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--teal-deep)]" />
            <span>
              Acepto las{" "}
              <Link href="/es/condicions" target="_blank" className="font-semibold text-[var(--ink)] underline underline-offset-2">
                condiciones del servicio
              </Link>{" "}
              y el{" "}
              <Link
                href="/es/encarregat-tractament"
                target="_blank"
                className="font-semibold text-[var(--ink)] underline underline-offset-2"
              >
                contrato de encargo del tratamiento
              </Link>{" "}
              en nombre del restaurante.
            </span>
          </label>
          {missing && (
            <p role="alert" className="text-sm text-red-700">
              Marca la casilla para continuar.
            </p>
          )}
          <Button className="w-full">Aceptar y continuar</Button>
        </form>
      </div>
    </main>
  );
}
