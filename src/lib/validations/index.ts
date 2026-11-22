import { z } from "zod";
import { RESERVATION_STATUSES } from "@/domain/reservations/status";

export const availabilityQuerySchema = z.object({
  venueId: z.string().optional(),
  slug: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  partySize: z.coerce.number().int().min(1).max(50),
  serviceId: z.string().optional(),
  /** "1": huecos de todos los servicios del día (widget). */
  all: z.enum(["1", "true"]).optional(),
});

export const createReservationSchema = z.object({
  slug: z.string().min(1),
  serviceId: z.string().min(1),
  dateTime: z.string().datetime(),
  partySize: z.coerce.number().int().min(1).max(50),
  firstName: z.string().min(1).max(100),
  lastName: z.string().max(100).optional(),
  email: z.string().email(),
  phone: z.string().min(6).max(20).optional(),
  notes: z.string().max(500).optional(),
  allergies: z.string().max(500).optional(),
  source: z.enum(["WIDGET", "PHONE", "WALK_IN", "MARKETPLACE"]).default("WIDGET"),
  promoCode: z.string().max(32).optional(),
  occasion: z.string().max(40).optional(),
  /** Aceptación de la política de privacidad (obligatoria en canales online). */
  privacyAccepted: z.boolean().optional(),
  /** Consentimiento de comunicaciones comerciales (opt-in explícito). */
  marketingEmail: z.boolean().optional(),
  marketingPhone: z.boolean().optional(),
});

export const updateReservationSchema = z.object({
  status: z.enum(RESERVATION_STATUSES).optional(),
  /** Camarero asignado ("Atendido por"); null para quitarlo. */
  servedById: z.string().min(1).nullable().optional(),
  partySize: z.number().int().min(1).max(50).optional(),
  dateTime: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre (mínimo 2 caracteres)."),
  email: z.string().trim().toLowerCase().email("El email no es válido."),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
  venueName: z.string().trim().min(2, "Escribe el nombre de tu local (mínimo 2 caracteres).").max(80),
});

/** Alta de restaurante: además, aceptar condiciones y contrato de encargo. */
export const restaurantSignupSchema = signupSchema.extend({
  acceptLegal: z.literal(true, "Debes aceptar las condiciones del servicio y el contrato de encargo del tratamiento."),
});

/** Venue fields asked by /signup, reused by the dashboard "create venue" flow. */
export const createVenueSchema = signupSchema.pick({ venueName: true });

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const dinerSignupSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  referralCode: z.string().max(32).optional(),
});

export {
  marketplaceSearchExtendedSchema as marketplaceSearchSchema,
  venueIdentitySchema,
  venueAmbienceSchema,
  venuePricingSchema,
  venueAwardsSchema,
  venueLinksSchema,
  venuePreferencesSchema,
} from "@/domain/venue/taxonomy";

export const checkoutSchema = z.object({
  slug: z.string().min(1),
  serviceId: z.string().min(1),
  dateTime: z.string().datetime(),
  partySize: z.coerce.number().int().min(1).max(50),
  firstName: z.string().min(1).max(100),
  lastName: z.string().max(100).optional(),
  email: z.string().email(),
  phone: z.string().min(6).max(20).optional(),
  notes: z.string().max(500).optional(),
  allergies: z.string().max(500).optional(),
  promoCode: z.string().max(32).optional(),
  privacyAccepted: z.boolean().optional(),
  marketingEmail: z.boolean().optional(),
  marketingPhone: z.boolean().optional(),
});

export const reviewSchema = z.object({
  reservationId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

export const waitlistSchema = z.object({
  slug: z.string(),
  serviceId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  partySize: z.coerce.number().int().min(1).max(50),
  firstName: z.string().min(1),
  lastName: z.string().optional(),
  email: z.string().email(),
  phone: z.string().optional(),
  preferredTime: z.string().optional(),
});
