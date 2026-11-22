/** Puro (usable en cliente): no importa qrcode. */
/**
 * Pasos para enlazar el botón "Reservar" desde Google Business Profile
 * (enlace de reservas propio; no requiere ser partner de Reserve with Google).
 */
export const GOOGLE_BOOKING_STEPS = [
  "Entra en business.google.com (o busca el nombre de tu restaurante en Google con la cuenta que lo gestiona).",
  "Pulsa «Editar perfil» → «Más» → «Reservas» (en algunos perfiles aparece como «Enlaces de reserva»).",
  "Añade un enlace de reserva y pega tu enlace público. Márcalo como preferido si tienes varios.",
  "Guarda. Google puede tardar hasta unos días en mostrar el botón «Reservar» en tu ficha y en Maps.",
] as const;
