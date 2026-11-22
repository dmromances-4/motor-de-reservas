"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Error de una sección del panel: mensaje claro, reintentar sin recargar la
 * página entera y volver al Resumen. El detalle técnico va a la consola.
 */
export default function SectionError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-xl rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center shadow-soft sm:p-8">
      <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" aria-hidden />
      <h2 className="font-display mt-3 text-xl font-semibold text-[var(--ink)]">No hemos podido cargar esta sección</h2>
      <p className="mt-2 text-sm text-[var(--muted)]">
        Puede ser un corte momentáneo. Vuelve a intentarlo; si se repite, avísanos
        {error.digest ? (
          <>
            {" "}con el código <code className="rounded bg-[var(--bg-2)] px-1">{error.digest}</code>
          </>
        ) : null}
        .
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button onClick={() => unstable_retry()}>
          <RotateCcw className="h-4 w-4" aria-hidden /> Reintentar
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard">Ir al Resumen</Link>
        </Button>
      </div>
    </div>
  );
}
