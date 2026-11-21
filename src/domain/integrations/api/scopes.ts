/**
 * Permisos (scopes) de las claves de API públicas.
 * Cada endpoint de /api/v1 declara el scope que necesita y el wrapper HTTP
 * lo verifica antes de ejecutar nada.
 */
export const API_SCOPES = [
  "availability:read",
  "reservations:read",
  "reservations:write",
  "guests:read",
  "guests:write",
  "venue:read",
  "webhooks:manage",
] as const;

export type ApiScope = (typeof API_SCOPES)[number];

export const API_SCOPE_LABELS: Record<ApiScope, string> = {
  "availability:read": "Consultar disponibilidad",
  "reservations:read": "Ver reservas",
  "reservations:write": "Crear, modificar y cancelar reservas",
  "guests:read": "Ver clientes (CRM)",
  "guests:write": "Crear y actualizar clientes",
  "venue:read": "Ver datos del local, servicios, horarios, zonas y mesas",
  "webhooks:manage": "Gestionar webhooks (suscripciones)",
};

/** Plantillas de permisos habituales para el formulario de creación. */
export const SCOPE_PRESETS: Array<{ id: string; label: string; scopes: ApiScope[] }> = [
  {
    id: "readonly",
    label: "Solo lectura",
    scopes: ["availability:read", "reservations:read", "guests:read", "venue:read"],
  },
  {
    id: "booking",
    label: "Reservas (web, centralita IA, agencias)",
    scopes: ["availability:read", "reservations:read", "reservations:write", "venue:read"],
  },
  {
    id: "automation",
    label: "Automatización (Zapier, Make, n8n)",
    scopes: [...API_SCOPES],
  },
];

export function isApiScope(value: string): value is ApiScope {
  return (API_SCOPES as readonly string[]).includes(value);
}

export function normalizeScopes(values: readonly string[]): ApiScope[] {
  return API_SCOPES.filter((s) => values.includes(s));
}

/** `reservations:write` implica `reservations:read` (y lo mismo con guests). */
export function hasScope(granted: readonly string[], required: ApiScope): boolean {
  if (granted.includes(required)) return true;
  if (required.endsWith(":read")) {
    const write = required.replace(/:read$/, ":write");
    return granted.includes(write);
  }
  return false;
}
