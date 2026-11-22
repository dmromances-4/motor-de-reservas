import type { SiteDictionary } from "./types";

export const en: SiteDictionary = {
  meta: {
    title: "Taula Plena · Commission-free direct bookings for restaurants",
    description:
      "The booking system that fills your dining room and stops no-shows: your own commission-free widget, reminders and reconfirmation, card guarantees and a live floor plan. Try it free.",
    ogAlt: "Taula Plena: a full dining room, no no-shows",
  },
  skipToContent: "Skip to content",
  nav: {
    label: "Main navigation",
    features: "Features",
    how: "How it works",
    pricing: "Pricing",
    faq: "FAQ",
    contact: "Contact",
    login: "Log in",
    cta: "Try it free",
    language: "Language",
  },
  hero: {
    eyebrow: "Restaurant bookings · Made in Catalonia",
    title: "A full dining room.",
    titleAccent: "Every seat taken.",
    lead: "Taula Plena is the booking system that works for your restaurant, not for a platform: commission-free direct bookings from your own website, reminders that stop no-shows, and your floor under control from your phone.",
    ctaPrimary: "Try it free",
    ctaSecondary: "See how it works",
    trust: ["€0 commission per booking", "Set up in 5 minutes", "No lock-in"],
  },
  mock: {
    ariaLabel:
      "Example of the Taula Plena dashboard: lunch service with bookings, allergies and floor plan, plus the booking widget on a phone",
    panelTitle: "Lunch service",
    today: "Today",
    covers: "Covers",
    reservations: "Bookings",
    noShows: "No-shows",
    reconfirmed: "Reconfirmed",
    allergy: "Allergy: gluten",
    regular: "Regular guest",
    deposit: "Card guarantee",
    terrace: "Terrace",
    room: "Dining room",
    widgetTitle: "Book a table",
    widgetGuests: "2 guests · Saturday",
    widgetCta: "Confirm booking",
    zeroCommission: "Direct booking · €0 commission",
  },
  problems: {
    kicker: "Day to day",
    title: "We know where it hurts. So we fixed it.",
    lead: "Running a restaurant is intense enough without bookings becoming another headache.",
    before: "Before",
    after: "With Taula Plena",
    items: [
      {
        problem: "You pay a commission for every guest who had already found you.",
        title: "Platform commissions",
        solution:
          "The widget is yours: on your website, Instagram and Google Maps. Every booking comes in direct, commission-free, and the guest is yours.",
      },
      {
        problem: "Empty tables at 9 pm and nobody let you know.",
        title: "No-shows",
        solution:
          "Automatic reminders, one-click reconfirmation and, when needed, a deposit or a card guarantee. Guests who can't come, tell you.",
      },
      {
        problem: "The phone rings mid-service and the diary is on paper.",
        title: "The phone that never stops",
        solution:
          "The widget takes bookings 24/7 with real availability, instantly. Your team looks after the floor, not the phone.",
      },
      {
        problem: "Who's on table 12? Were they allergic? Have they been before?",
        title: "A chaotic floor",
        solution:
          "A live floor plan, a profile for every guest with allergies and history, and the whole team seeing the same thing on their phones.",
      },
    ],
  },
  features: {
    kicker: "Features",
    title: "Everything you need to fill the room. Nothing you won't use.",
    lead: "Real features, live today. What isn't ready yet, we say so.",
    soon: "Coming soon",
    items: [
      {
        title: "Your own widget, no commissions",
        desc: "Guests pick a day and party size and see free times straight away (13:00, 13:15…). In your colours and in Catalan, Spanish or English. One line to embed it on your site.",
      },
      {
        title: "Reminders and reconfirmation",
        desc: "Confirmation, reminder and reconfirmation request by email, with editable templates. Guests manage or cancel from a link.",
      },
      {
        title: "Deposits and card guarantees",
        desc: "For groups, special dates or every service: take a deposit or ask for a card as a guarantee. Secure payments with Stripe.",
      },
      {
        title: "Live floor plan and editor",
        desc: "Draw your dining room and terrace, combine tables and follow service live: who's arriving, who's seated, which table is freeing up.",
      },
      {
        title: "360º CRM",
        desc: "A profile for every guest with history, allergies, preferences and notes. Automatic tags (regular, VIP, no-show risk) and duplicate merging.",
      },
      {
        title: "Consent-based campaigns",
        desc: "Send news by email, SMS or WhatsApp only to guests who opted in, with one-click unsubscribe. GDPR built in.",
      },
      {
        title: "Analytics",
        desc: "Covers, bookings by channel, no-shows and occupancy by time slot. Compare periods and export to CSV.",
      },
      {
        title: "Team roles",
        desc: "Invite your team and decide who does what: owner, manager or floor staff (read-only). Phone alerts when a booking comes in.",
      },
      {
        title: "Set up in 5 minutes",
        desc: "A wizard guides you through hours, services, tables and the widget. When you finish, you can take bookings.",
      },
      {
        title: "Sign in with Google",
        desc: "Log in with your Google account or with email and password. No new passwords to remember.",
      },
      {
        title: "Appear on Google",
        desc: "A “Book” button on your Google profile (Reserve with Google) to take bookings from Search and Maps.",
        soon: true,
      },
      {
        title: "Integrations and API",
        desc: "Connect Taula Plena to your POS and tools, and automate with webhooks.",
        soon: true,
      },
    ],
  },
  how: {
    kicker: "How it works",
    title: "From zero to bookings in three steps",
    lead: "No installs, no endless training, no sales calls.",
    steps: [
      {
        title: "Sign up your restaurant",
        desc: "Create your account and the wizard asks for the basics: opening hours, services, capacity and tables. Five minutes.",
      },
      {
        title: "Customise the widget",
        desc: "Colours, language, booking rules, deposits. Add it to your website, Instagram or Google Maps.",
      },
      {
        title: "Take bookings",
        desc: "Bookings come in on their own, reminders go out on their own, and you see everything on the dashboard, from your phone too.",
      },
    ],
    cta: "Start now, it's free",
  },
  pricing: {
    kicker: "Pricing",
    title: "Clear, no surprises",
    lead: "Start for free and, if you like it, we'll talk about a plan that fits your restaurant.",
    plans: [
      {
        name: "Free trial",
        desc: "Every feature, so you can try it with real bookings.",
        bullets: [
          "Booking widget and full dashboard",
          "Reminders, reconfirmation and CRM",
          "No card needed to start",
          "No lock-in",
        ],
        cta: "Try it free",
        href: "signup",
        highlight: true,
        badge: "Recommended",
      },
      {
        name: "Talk to us",
        desc: "Groups, several venues or special requirements.",
        bullets: [
          "We help you migrate guests and bookings",
          "Floor plan and widget set up with you",
          "Team training",
          "Direct support",
        ],
        cta: "Talk to us",
        href: "contact",
      },
    ],
    note: "No per-booking commissions, ever: you pay for the service, not for every guest who walks in.",
  },
  faq: {
    kicker: "FAQ",
    title: "What people often ask us",
    items: [
      {
        q: "Do I need a card to try it?",
        a: "No. Create your account, set up your restaurant and start taking bookings without entering any payment details.",
      },
      {
        q: "Who owns the guest data?",
        a: "You do. The restaurant is the data controller and Taula Plena is the processor: we only process data to provide the service, we sign a data processing agreement (GDPR, art. 28) and you can export it whenever you like.",
      },
      {
        q: "Can I import my existing guests?",
        a: "Yes. Import a CSV with name, email, phone, allergies and consents, and the system detects duplicates. We can help with the migration if you want.",
      },
      {
        q: "Does it work on mobile?",
        a: "Yes. The dashboard is designed for phones and tablets, can be installed as an app and alerts you when a new booking comes in.",
      },
      {
        q: "Can I put the widget on my website?",
        a: "Yes, with one line of code or a direct link. You can also add it to Instagram, WhatsApp or your Google Maps profile.",
      },
      {
        q: "How does it reduce no-shows?",
        a: "With automatic reminders, a reconfirmation request before service and, if you want, a deposit or card guarantee for the bookings you choose.",
      },
      {
        q: "Do you charge a commission per booking?",
        a: "No. Neither for widget bookings nor for the ones you enter yourself. You pay for the service, not per guest.",
      },
      {
        q: "Is there a minimum term?",
        a: "No. You can cancel whenever you like and take your data with you.",
      },
      {
        q: "Which languages can guests book in?",
        a: "The widget is available in Catalan, Spanish and English, using the language you configure or the one the guest asks for.",
      },
      {
        q: "Can I use Taula Plena alongside another platform?",
        a: "Yes. Many restaurants start by adding the widget to their website and leave the other channels as they are. Little by little, direct bookings take over.",
      },
    ],
  },
  contact: {
    kicker: "Contact",
    title: "Let's talk about your restaurant",
    lead: "Tell us how you work and we'll reply within one working day. No sales calls unless you ask for one.",
    direct: "Prefer to start on your own? Create your account in five minutes.",
    name: "Name",
    venue: "Restaurant",
    email: "Email",
    phone: "Phone",
    message: "Message",
    messagePlaceholder: "How many covers you have, how you take bookings today, what you'd like to improve…",
    optional: "optional",
    privacy: "By sending this you agree that we process this data to reply to you, as described in our",
    privacyLink: "privacy policy",
    submit: "Send message",
    sending: "Sending…",
    successTitle: "Message received!",
    success: "Thank you. We'll reply to your email within one working day.",
    honeypot: "Leave this field empty",
    errors: {
      name: "Please enter your name.",
      venue: "Please enter your restaurant's name.",
      email: "That email address isn't valid.",
      phone: "That phone number isn't valid.",
      message: "Tell us a little more (at least 10 characters).",
      rateLimited: "You've sent too many messages in a row. Please try again in a while.",
      generic: "We couldn't send your message. Please try again.",
    },
  },
  footer: {
    tagline: "Direct bookings, no commissions, no no-shows.",
    product: "Product",
    legal: "Legal",
    access: "Log in",
    explore: "Explore restaurants",
    help: "Help",
    signup: "Create account",
    contact: "Contact",
    legalNotice: "Legal notice",
    terms: "Terms of service",
    dpa: "Data processing agreement",
    privacy: "Privacy",
    rights: "All rights reserved.",
  },
};
