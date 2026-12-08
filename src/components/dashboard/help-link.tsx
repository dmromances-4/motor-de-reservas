import { CircleHelp } from "lucide-react";
import { PANEL_HELP_LOCALE, getHelpGuide, panelHelpHref, type HelpGuideId } from "@/content/help";
import { cn } from "@/lib/utils";

/**
 * Enlace contextual "?" del panel hacia su guía del centro de ayuda (en el
 * idioma del panel, en otra pestaña para no perder lo que se está editando).
 * Componente de servidor: el contenido de la ayuda no viaja al navegador.
 */
export function HelpLink({
  guide,
  anchor,
  className,
}: {
  guide: HelpGuideId;
  anchor?: string;
  className?: string;
}) {
  const title = getHelpGuide(PANEL_HELP_LOCALE, guide).title;
  return (
    <a
      href={panelHelpHref(guide, anchor)}
      target="_blank"
      rel="noopener"
      title={`Ayuda: ${title}`}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--ink)] outline-none hover:border-[var(--teal)] focus-visible:ring-2 focus-visible:ring-[var(--teal)]",
        className,
      )}
    >
      <CircleHelp className="h-4 w-4 text-[var(--teal-deep)]" aria-hidden />
      <span>¿Cómo funciona?</span>
      <span className="sr-only"> Ayuda: {title} (se abre en otra pestaña)</span>
    </a>
  );
}
