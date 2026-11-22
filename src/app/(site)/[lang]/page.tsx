import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BellRing,
  CalendarCheck2,
  Check,
  CreditCard,
  LayoutGrid,
  LogIn,
  Megaphone,
  Plug,
  Rocket,
  Search,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContactForm } from "@/components/site/contact-form";
import { ProductMock } from "@/components/site/product-mock";
import { SECTION_IDS, SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { PUBLIC_CONTACT_EMAIL, getSiteDictionary } from "@/content/site";
import { BRAND_NAME } from "@/lib/brand";
import { SITE_LOCALE_LABELS, languageAlternates, localePath, toSiteLocale } from "@/lib/i18n/site";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const lang = toSiteLocale((await params).lang);
  const t = getSiteDictionary(lang);
  return {
    title: { absolute: t.meta.title },
    description: t.meta.description,
    alternates: { canonical: localePath(lang), languages: languageAlternates("/") },
    openGraph: {
      title: t.meta.title,
      description: t.meta.description,
      url: localePath(lang),
      siteName: BRAND_NAME,
      locale: SITE_LOCALE_LABELS[lang].og,
      type: "website",
    },
    twitter: { card: "summary_large_image", title: t.meta.title, description: t.meta.description },
  };
}

const FEATURE_ICONS = [
  CalendarCheck2,
  BellRing,
  CreditCard,
  LayoutGrid,
  UserRound,
  Megaphone,
  BarChart3,
  Users,
  Rocket,
  LogIn,
  Search,
  Plug,
];

function SectionHeading({ id, kicker, title, lead }: { id: string; kicker: string; title: string; lead?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--indigo)]">{kicker}</p>
      <h2 id={`${id}-title`} className="font-display mt-3 text-3xl font-semibold text-[var(--ink)] sm:text-4xl">
        {title}
      </h2>
      {lead && <p className="mt-4 text-lg text-[var(--muted)]">{lead}</p>}
    </div>
  );
}

export default async function LandingPage({ params }: PageProps<"/[lang]">) {
  const lang = toSiteLocale((await params).lang);
  const t = getSiteDictionary(lang);
  const signup = `/signup?lang=${lang}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: BRAND_NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: t.meta.description,
    inLanguage: lang,
    email: PUBLIC_CONTACT_EMAIL,
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR", description: t.pricing.plans[0].name },
  };

  return (
    <>
      <SiteHeader lang={lang} t={t} path="/" />
      <main id="contingut" className="overflow-x-clip">
        {/* Hero */}
        <section aria-labelledby="hero-title" className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:pb-28">
          <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_1fr]">
            <div className="animate-rise">
              <p className="inline-flex items-center gap-2 rounded-full bg-[var(--teal-soft)] px-3.5 py-1.5 text-xs font-semibold text-[#0f6b62]">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--teal-deep)]" />
                {t.hero.eyebrow}
              </p>
              <h1
                id="hero-title"
                className="font-display mt-6 text-[2.6rem] font-semibold leading-[1.04] text-[var(--ink)] sm:text-6xl"
              >
                {t.hero.title} <span className="brand-gradient-text">{t.hero.titleAccent}</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-[var(--muted)]">{t.hero.lead}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg">
                  <Link href={signup}>
                    {t.hero.ctaPrimary}
                    <ArrowRight aria-hidden className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href={`#${SECTION_IDS.how}`}>{t.hero.ctaSecondary}</a>
                </Button>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-[var(--text)]">
                {t.hero.trust.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check aria-hidden className="h-4 w-4 text-[var(--teal-deep)]" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="animate-rise pb-8 [animation-delay:120ms]">
              <ProductMock t={t.mock} />
            </div>
          </div>
        </section>

        {/* Problema → solución */}
        <section aria-labelledby="problemes-title" className="border-y border-[var(--line)] bg-[var(--surface)] py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading id="problemes" kicker={t.problems.kicker} title={t.problems.title} lead={t.problems.lead} />
            <ul className="mt-14 grid gap-5 md:grid-cols-2">
              {t.problems.items.map((item) => (
                <li key={item.title} className="rounded-3xl border border-[var(--line)] bg-[var(--bg)] p-6 sm:p-7">
                  <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{item.title}</h3>
                  <p className="mt-4 flex gap-3 text-[var(--muted)]">
                    <span className="mt-0.5 shrink-0 rounded-full bg-[var(--line)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text)]">
                      {t.problems.before}
                    </span>
                    <span className="line-through decoration-[var(--muted-2)]/50">{item.problem}</span>
                  </p>
                  <p className="mt-3 flex gap-3 text-[var(--text)]">
                    <span className="mt-0.5 shrink-0 rounded-full bg-[var(--ink)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
                      {t.problems.after}
                    </span>
                    <span>{item.solution}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Funcionalidades */}
        <section id={SECTION_IDS.features} aria-labelledby="features-title" className="scroll-mt-20 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading id="features" kicker={t.features.kicker} title={t.features.title} lead={t.features.lead} />
            <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {t.features.items.map((f, i) => {
                const Icon = FEATURE_ICONS[i] ?? Sparkles;
                return (
                  <li
                    key={f.title}
                    className={`rounded-3xl border p-6 ${
                      f.soon
                        ? "border-dashed border-[var(--line-strong)] bg-transparent"
                        : "shadow-soft border-[var(--line)] bg-[var(--surface)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl ${
                          f.soon ? "bg-[var(--bg-2)] text-[var(--muted)]" : "bg-[var(--indigo-soft)] text-[var(--indigo-deep)]"
                        }`}
                      >
                        <Icon aria-hidden className="h-5 w-5" />
                      </span>
                      {f.soon && (
                        <span className="rounded-full bg-[#fff1d6] px-2.5 py-1 text-[11px] font-semibold text-[#8a5a00]">
                          {t.features.soon}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-5 text-lg font-semibold text-[var(--ink)]">{f.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{f.desc}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Cómo funciona */}
        <section
          id={SECTION_IDS.how}
          aria-labelledby="how-title"
          className="brand-gradient scroll-mt-20 py-20 text-white sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--teal)]">{t.how.kicker}</p>
              <h2 id="how-title" className="font-display mt-3 text-3xl font-semibold sm:text-4xl">
                {t.how.title}
              </h2>
              <p className="mt-4 text-lg text-white/80">{t.how.lead}</p>
            </div>
            <ol className="mt-14 grid gap-5 md:grid-cols-3">
              {t.how.steps.map((step, i) => (
                <li key={step.title} className="rounded-3xl border border-white/15 bg-white/[0.06] p-6 backdrop-blur-sm">
                  <span className="font-display inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--teal)] text-lg font-semibold text-[var(--ink)]">
                    {i + 1}
                  </span>
                  <h3 className="font-display mt-5 text-xl font-semibold">{step.title}</h3>
                  <p className="mt-2 leading-relaxed text-white/80">{step.desc}</p>
                </li>
              ))}
            </ol>
            <div className="mt-12 text-center">
              <Button asChild size="lg">
                <Link href={signup}>
                  {t.how.cta}
                  <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Precios */}
        <section id={SECTION_IDS.pricing} aria-labelledby="pricing-title" className="scroll-mt-20 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading id="pricing" kicker={t.pricing.kicker} title={t.pricing.title} lead={t.pricing.lead} />
            <ul className="mx-auto mt-14 grid max-w-4xl gap-5 md:grid-cols-2">
              {t.pricing.plans.map((plan) => (
                <li
                  key={plan.name}
                  className={`relative flex flex-col rounded-3xl border p-7 ${
                    plan.highlight
                      ? "shadow-soft border-[var(--ink)] bg-[var(--surface)]"
                      : "border-[var(--line)] bg-[var(--surface)]"
                  }`}
                >
                  {plan.badge && (
                    <span className="absolute -top-3 left-7 rounded-full bg-[var(--ink)] px-3 py-1 text-xs font-semibold text-white">
                      {plan.badge}
                    </span>
                  )}
                  <h3 className="font-display text-2xl font-semibold text-[var(--ink)]">{plan.name}</h3>
                  <p className="mt-2 text-[var(--muted)]">{plan.desc}</p>
                  <ul className="mt-6 flex-1 space-y-3 text-[15px] text-[var(--text)]">
                    {plan.bullets.map((b) => (
                      <li key={b} className="flex gap-3">
                        <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[var(--teal-deep)]" />
                        {b}
                      </li>
                    ))}
                  </ul>
                  <Button asChild size="lg" variant={plan.highlight ? "default" : "outline"} className="mt-8 w-full">
                    {plan.href === "signup" ? (
                      <Link href={signup}>{plan.cta}</Link>
                    ) : (
                      <a href={`#${SECTION_IDS.contact}`}>{plan.cta}</a>
                    )}
                  </Button>
                </li>
              ))}
            </ul>
            <p className="mx-auto mt-8 max-w-2xl text-center text-sm font-medium text-[var(--text)]">{t.pricing.note}</p>
          </div>
        </section>

        {/* FAQ */}
        <section
          id={SECTION_IDS.faq}
          aria-labelledby="faq-title"
          className="scroll-mt-20 border-y border-[var(--line)] bg-[var(--surface)] py-20 sm:py-24"
        >
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <SectionHeading id="faq" kicker={t.faq.kicker} title={t.faq.title} />
            <div className="mt-12 divide-y divide-[var(--line)] rounded-3xl border border-[var(--line)]">
              {t.faq.items.map((item) => (
                <details key={item.q} className="group px-5 sm:px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-semibold text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] [&::-webkit-details-marker]:hidden">
                    <h3 className="text-base">{item.q}</h3>
                    <span
                      aria-hidden
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-2)] text-lg leading-none transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="pb-5 leading-relaxed text-[var(--muted)]">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Contacto */}
        <section id={SECTION_IDS.contact} aria-labelledby="contact-title" className="scroll-mt-20 py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--indigo)]">{t.contact.kicker}</p>
              <h2 id="contact-title" className="font-display mt-3 text-3xl font-semibold text-[var(--ink)] sm:text-4xl">
                {t.contact.title}
              </h2>
              <p className="mt-4 text-lg text-[var(--muted)]">{t.contact.lead}</p>
              <p className="mt-6 text-[var(--text)]">
                <a
                  href={`mailto:${PUBLIC_CONTACT_EMAIL}`}
                  className="font-semibold text-[var(--ink)] underline decoration-[var(--teal)] decoration-2 underline-offset-4"
                >
                  {PUBLIC_CONTACT_EMAIL}
                </a>
              </p>
              <div className="mt-8 rounded-3xl border border-[var(--line)] bg-[var(--bg-2)] p-6">
                <p className="text-[var(--text)]">{t.contact.direct}</p>
                <Button asChild className="mt-4">
                  <Link href={signup}>
                    {t.nav.cta}
                    <ArrowRight aria-hidden className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
            <ContactForm lang={lang} t={t.contact} />
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} t={t} onLanding />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
