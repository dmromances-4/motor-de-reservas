/**
 * Esqueleto de carga común a las secciones del panel: cabecera y tarjetas
 * grises con pulso suave (se respeta prefers-reduced-motion).
 */
export default function SectionLoading() {
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-6xl space-y-6">
      <span className="sr-only">Cargando…</span>
      <div className="space-y-2" aria-hidden>
        <div className="h-3 w-24 animate-pulse rounded bg-[var(--line)] motion-reduce:animate-none" />
        <div className="h-8 w-56 max-w-full animate-pulse rounded-lg bg-[var(--line)] motion-reduce:animate-none" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-[var(--line)] bg-[var(--surface)] motion-reduce:animate-none" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-[var(--line)] bg-[var(--surface)] motion-reduce:animate-none" aria-hidden />
    </div>
  );
}
