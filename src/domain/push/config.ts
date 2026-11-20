/**
 * Configuración VAPID para Web Push.
 *
 * Si falta cualquiera de las tres variables, el push queda desactivado:
 * no se envía nada, no se lanzan errores y el botón del dashboard muestra
 * "no disponible".
 */
export type VapidConfig = {
  publicKey: string;
  privateKey: string;
  subject: string;
};

export function getVapidConfig(
  env: Record<string, string | undefined> = process.env,
): VapidConfig | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  const subject = env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) return null;
  return { publicKey, privateKey, subject };
}

export function isPushEnabled(): boolean {
  return getVapidConfig() !== null;
}

/** Clave pública para el navegador (solo se expone la pública). */
export function getVapidPublicKey(): string | null {
  return getVapidConfig()?.publicKey ?? null;
}
