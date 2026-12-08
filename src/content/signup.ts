import type { SiteLocale } from "@/lib/i18n/site";

/** Textos de /signup (alta de restaurante) en ca / es / en. */
export type SignupStrings = {
  metaTitle: string;
  title: string;
  subtitle: string;
  google: string;
  googleConnecting: string;
  or: string;
  name: string;
  venueName: string;
  email: string;
  password: string;
  passwordHint: string;
  submit: string;
  submitting: string;
  haveAccount: string;
  login: string;
  acceptPrefix: string;
  terms: string;
  and: string;
  dpa: string;
  acceptSuffix: string;
  privacyNote: string;
  privacy: string;
  googleNeedsAccept: string;
  errors: {
    name: string;
    venueName: string;
    email: string;
    password: string;
    acceptLegal: string;
    emailTaken: string;
    generic: string;
  };
};

const ca: SignupStrings = {
  metaTitle: "Crea el compte del teu restaurant",
  title: "Crea el teu compte",
  subtitle: "El teu widget de reserves funcionant en 5 minuts, sense comissions.",
  google: "Registra't amb Google",
  googleConnecting: "Connectant amb Google…",
  or: "o",
  name: "El teu nom",
  venueName: "Nom del restaurant",
  email: "Email",
  password: "Contrasenya",
  passwordHint: "Mínim 8 caràcters.",
  submit: "Crear compte",
  submitting: "Creant…",
  haveAccount: "Ja tens compte?",
  login: "Inicia sessió",
  acceptPrefix: "Accepto les",
  terms: "condicions del servei",
  and: "i el",
  dpa: "contracte d'encàrrec del tractament",
  acceptSuffix: "en nom del restaurant.",
  privacyNote: "Tractarem les teves dades segons la",
  privacy: "política de privacitat",
  googleNeedsAccept: "Marca primer la casella de les condicions per registrar-te amb Google.",
  errors: {
    name: "Escriu el teu nom (mínim 2 caràcters).",
    venueName: "Escriu el nom del restaurant (mínim 2 caràcters).",
    email: "L'email no és vàlid.",
    password: "La contrasenya ha de tenir almenys 8 caràcters.",
    acceptLegal: "Has d'acceptar les condicions del servei i el contracte d'encàrrec del tractament.",
    emailTaken: "Aquest email ja té un compte. Inicia sessió o recupera la contrasenya.",
    generic: "No s'ha pogut crear el compte. Torna-ho a provar.",
  },
};

const es: SignupStrings = {
  metaTitle: "Crea la cuenta de tu restaurante",
  title: "Crear cuenta",
  subtitle: "Tu widget de reservas funcionando en 5 minutos, sin comisiones.",
  google: "Registrarme con Google",
  googleConnecting: "Conectando con Google…",
  or: "o",
  name: "Tu nombre",
  venueName: "Nombre del local",
  email: "Email",
  password: "Contraseña",
  passwordHint: "Mínimo 8 caracteres.",
  submit: "Crear cuenta",
  submitting: "Creando…",
  haveAccount: "¿Ya tienes cuenta?",
  login: "Inicia sesión",
  acceptPrefix: "Acepto las",
  terms: "condiciones del servicio",
  and: "y el",
  dpa: "contrato de encargo del tratamiento",
  acceptSuffix: "en nombre del restaurante.",
  privacyNote: "Trataremos tus datos según la",
  privacy: "política de privacidad",
  googleNeedsAccept: "Marca primero la casilla de las condiciones para registrarte con Google.",
  errors: {
    name: "Escribe tu nombre (mínimo 2 caracteres).",
    venueName: "Escribe el nombre de tu local (mínimo 2 caracteres).",
    email: "El email no es válido.",
    password: "La contraseña debe tener al menos 8 caracteres.",
    acceptLegal: "Debes aceptar las condiciones del servicio y el contrato de encargo del tratamiento.",
    emailTaken: "Ese email ya tiene una cuenta. Inicia sesión o recupera tu contraseña.",
    generic: "No se ha podido crear la cuenta. Inténtalo de nuevo.",
  },
};

const en: SignupStrings = {
  metaTitle: "Create your restaurant account",
  title: "Create your account",
  subtitle: "Your booking widget up and running in 5 minutes, commission-free.",
  google: "Sign up with Google",
  googleConnecting: "Connecting to Google…",
  or: "or",
  name: "Your name",
  venueName: "Restaurant name",
  email: "Email",
  password: "Password",
  passwordHint: "At least 8 characters.",
  submit: "Create account",
  submitting: "Creating…",
  haveAccount: "Already have an account?",
  login: "Log in",
  acceptPrefix: "I accept the",
  terms: "terms of service",
  and: "and the",
  dpa: "data processing agreement",
  acceptSuffix: "on behalf of the restaurant.",
  privacyNote: "We will process your data as described in our",
  privacy: "privacy policy",
  googleNeedsAccept: "Tick the terms box first to sign up with Google.",
  errors: {
    name: "Enter your name (at least 2 characters).",
    venueName: "Enter your restaurant's name (at least 2 characters).",
    email: "That email address isn't valid.",
    password: "Your password must be at least 8 characters.",
    acceptLegal: "You must accept the terms of service and the data processing agreement.",
    emailTaken: "That email already has an account. Log in or reset your password.",
    generic: "We couldn't create your account. Please try again.",
  },
};

const STRINGS: Record<SiteLocale, SignupStrings> = { ca, es, en };

export function signupStrings(lang: SiteLocale): SignupStrings {
  return STRINGS[lang];
}

/** Traduce la respuesta de error de POST /api/signup. */
export function signupErrorMessage(
  t: SignupStrings,
  res: { status: number; field?: string; code?: string },
): string {
  if (res.code === "EMAIL_TAKEN") return t.errors.emailTaken;
  switch (res.field) {
    case "name":
    case "venueName":
    case "email":
    case "password":
    case "acceptLegal":
      return t.errors[res.field];
    default:
      return t.errors.generic;
  }
}
