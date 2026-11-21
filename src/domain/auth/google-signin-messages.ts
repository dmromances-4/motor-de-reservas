/** Códigos de error del login con Google y su texto (seguro para el navegador). */
export type GoogleSignInError =
  | "google_unverified"
  | "google_in_use"
  | "google_already_linked"
  | "invite_invalid"
  | "invite_email_mismatch"
  | "invite_diner"
  | "link_session";

export const GOOGLE_ERROR_MESSAGES: Record<GoogleSignInError | "default", string> = {
  google_unverified: "Tu cuenta de Google no tiene el email verificado.",
  google_in_use: "Esa cuenta de Google ya está vinculada a otro usuario.",
  google_already_linked: "Ya tienes una cuenta de Google vinculada. Desvincúlala primero.",
  invite_invalid: "La invitación no es válida o ha caducado.",
  invite_email_mismatch:
    "La invitación es para otro email. Entra con la cuenta de Google de ese email.",
  invite_diner: "Ese email pertenece a una cuenta de comensal y no puede unirse a un equipo.",
  link_session: "Tu sesión ha caducado. Vuelve a iniciar sesión e inténtalo de nuevo.",
  default: "No se ha podido iniciar sesión con Google. Inténtalo de nuevo.",
};
