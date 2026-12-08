/** Estructura de los textos de la web pública (landing) en cada idioma. */
export type SiteDictionary = {
  meta: { title: string; description: string; ogAlt: string };
  skipToContent: string;
  nav: {
    label: string;
    features: string;
    how: string;
    pricing: string;
    faq: string;
    contact: string;
    login: string;
    cta: string;
    language: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    titleAccent: string;
    lead: string;
    ctaPrimary: string;
    ctaSecondary: string;
    trust: string[];
  };
  mock: {
    ariaLabel: string;
    panelTitle: string;
    today: string;
    covers: string;
    reservations: string;
    noShows: string;
    reconfirmed: string;
    allergy: string;
    regular: string;
    deposit: string;
    terrace: string;
    room: string;
    widgetTitle: string;
    widgetGuests: string;
    widgetCta: string;
    zeroCommission: string;
  };
  problems: {
    kicker: string;
    title: string;
    lead: string;
    items: { problem: string; title: string; solution: string }[];
    before: string;
    after: string;
  };
  features: {
    kicker: string;
    title: string;
    lead: string;
    soon: string;
    items: { title: string; desc: string; soon?: boolean }[];
  };
  how: {
    kicker: string;
    title: string;
    lead: string;
    steps: { title: string; desc: string }[];
    cta: string;
  };
  pricing: {
    kicker: string;
    title: string;
    lead: string;
    plans: {
      name: string;
      desc: string;
      bullets: string[];
      cta: string;
      href: "signup" | "contact";
      highlight?: boolean;
      badge?: string;
    }[];
    note: string;
  };
  faq: { kicker: string; title: string; items: { q: string; a: string }[] };
  contact: {
    kicker: string;
    title: string;
    lead: string;
    direct: string;
    name: string;
    venue: string;
    email: string;
    phone: string;
    message: string;
    messagePlaceholder: string;
    optional: string;
    privacy: string;
    privacyLink: string;
    submit: string;
    sending: string;
    successTitle: string;
    success: string;
    honeypot: string;
    errors: {
      name: string;
      venue: string;
      email: string;
      phone: string;
      message: string;
      rateLimited: string;
      generic: string;
    };
  };
  footer: {
    tagline: string;
    product: string;
    legal: string;
    access: string;
    explore: string;
    help: string;
    signup: string;
    contact: string;
    legalNotice: string;
    terms: string;
    dpa: string;
    privacy: string;
    rights: string;
  };
};
