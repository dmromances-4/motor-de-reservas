import { getSettingsAccess } from "@/lib/settings-access";
import { getGettingStarted } from "@/domain/onboarding/onboarding-service";
import { GettingStartedPanel } from "./getting-started-panel";

/**
 * Checklist "Primeros pasos" del panel. Componente de servidor autocontenido:
 * basta con montarlo (`<GettingStarted venueId={…} />`) donde se quiera. No
 * pinta nada si el local ya lo completó, lo ocultó o el usuario no puede
 * configurar el local (personal de sala).
 */
export async function GettingStarted({ venueId }: { venueId: string }) {
  const [access, data] = await Promise.all([getSettingsAccess(venueId), getGettingStarted(venueId)]);
  if (!access.canEdit || !data) return null;
  if (!data.visible && !data.wizardPending && !data.sampleData) return null;
  return <GettingStartedPanel venueId={venueId} data={data} />;
}
