/**
 * Datos del titular de Taula Plena para los textos legales.
 * Mientras alguno sea null, los textos muestran un marcador [PENDENT: …] y el
 * aviso "Esborrany pendent de revisió". Rellenar aquí (un único sitio).
 */
export const LEGAL_ENTITY: {
  holder: string | null;
  nif: string | null;
  address: string | null;
  registry: string | null;
  jurisdiction: string | null;
  hosting: string | null;
} = {
  /** Nombre y apellidos o razón social del titular. */
  holder: null,
  /** NIF / CIF. */
  nif: null,
  /** Domicilio social o profesional completo. */
  address: null,
  /** Datos registrales (Registro Mercantil) o "No aplica" si es autónomo. */
  registry: null,
  /** Ciudad de los juzgados competentes (condiciones del servicio). */
  jurisdiction: null,
  /** Proveedor de alojamiento de los servidores y país. */
  hosting: null,
};

/** Email público de contacto y para temas legales / ejercicio de derechos. */
export const LEGAL_EMAIL = "hola@taulaplena.com";

/**
 * Versión vigente de las condiciones del servicio y del contrato de encargado.
 * Se guarda con la aceptación en el alta: cámbiala al modificar esos textos.
 */
export const LEGAL_VERSION = "2026-11-22";

export type LegalEntityKey = keyof typeof LEGAL_ENTITY;

export function legalHasPending(entity = LEGAL_ENTITY): boolean {
  return Object.values(entity).some((v) => v === null || v.trim() === "");
}
