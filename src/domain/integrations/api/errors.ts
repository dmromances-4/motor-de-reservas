import type { ZodError } from "zod";

/**
 * Errores de la API pública. Todas las respuestas de error tienen la forma
 * `{ "error": { "code", "message", "details" } }`.
 */
export const API_ERROR_STATUS = {
  unauthorized: 401,
  insufficient_scope: 403,
  forbidden: 403,
  not_found: 404,
  method_not_allowed: 405,
  conflict: 409,
  idempotency_in_progress: 409,
  slot_unavailable: 409,
  invalid_transition: 409,
  idempotency_key_reused: 422,
  validation_error: 422,
  invalid_json: 400,
  bad_request: 400,
  rate_limited: 429,
  internal_error: 500,
} as const;

export type ApiErrorCode = keyof typeof API_ERROR_STATUS;

export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }

  get status(): number {
    return API_ERROR_STATUS[this.code];
  }

  toJSON() {
    return {
      error: {
        code: this.code,
        message: this.message,
        details: this.details ?? null,
      },
    };
  }
}

export function validationError(error: ZodError, where = "body"): ApiError {
  return new ApiError(
    "validation_error",
    "La petición no es válida",
    error.issues.map((i) => ({
      in: where,
      path: i.path.join("."),
      code: i.code,
      message: i.message,
    })),
  );
}

/**
 * Traduce los errores de dominio (`throw new Error("SLOT_UNAVAILABLE")`) a
 * errores de API con mensaje legible.
 */
const DOMAIN_ERRORS: Record<string, [ApiErrorCode, string]> = {
  SLOT_UNAVAILABLE: ["slot_unavailable", "No hay disponibilidad para esa hora y número de personas"],
  SERVICE_NOT_FOUND: ["validation_error", "El servicio no existe o no está activo"],
  VENUE_NOT_FOUND: ["not_found", "Local no encontrado"],
  NOT_FOUND: ["not_found", "Recurso no encontrado"],
  INVALID_TRANSITION: ["invalid_transition", "Cambio de estado no permitido desde el estado actual"],
  INVALID_TABLES: ["validation_error", "Alguna mesa no existe en este local"],
  CAPACITY_TOO_LOW: ["validation_error", "Las mesas elegidas no tienen capacidad suficiente"],
  TABLE_BLOCKED: ["conflict", "Alguna mesa está bloqueada"],
  TABLE_CONFLICT: ["slot_unavailable", "Alguna mesa ya está ocupada a esa hora"],
  INVALID_STAFF: ["validation_error", "El miembro del equipo no pertenece al local"],
};

export function fromDomainError(e: unknown): ApiError | null {
  if (e instanceof ApiError) return e;
  if (e instanceof Error && DOMAIN_ERRORS[e.message]) {
    const [code, message] = DOMAIN_ERRORS[e.message];
    return new ApiError(code, message, { reason: e.message });
  }
  return null;
}
