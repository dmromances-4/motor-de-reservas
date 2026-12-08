import { prisma } from "@/lib/prisma";
import { LEGAL_VERSION } from "@/content/legal/entity";

/**
 * Aceptación de las Condiciones del servicio y del Contrato de encargo del
 * tratamiento por parte del restaurante (en el alta, con contraseña o con
 * Google). Se guarda la fecha y la versión aceptada.
 */

export function legalAcceptanceData(now: Date = new Date()) {
  return { legalAcceptedAt: now, legalVersion: LEGAL_VERSION };
}

/** ¿Debe aceptar (o volver a aceptar) la versión vigente? */
export function needsLegalAcceptance(user: { legalAcceptedAt: Date | null; legalVersion: string | null }): boolean {
  return !user.legalAcceptedAt || user.legalVersion !== LEGAL_VERSION;
}

export async function recordLegalAcceptance(userId: string, now: Date = new Date()) {
  await prisma.user.update({ where: { id: userId }, data: legalAcceptanceData(now) });
}
