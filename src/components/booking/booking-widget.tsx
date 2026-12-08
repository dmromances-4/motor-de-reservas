"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Loader2, Users } from "lucide-react";
import { AgentChatPanel } from "@/components/booking/agent-chat-panel";
import { resolveGuarantee, formatCents } from "@/domain/payments/guarantee";
import {
  WIDGET_FONTS,
  googleFontHref,
  pickLanguage,
  type WidgetConfig,
  type WidgetLanguage,
} from "@/domain/widget/config";
import { OCCASION_KEYS, WIDGET_LOCALES, widgetStrings } from "@/domain/widget/i18n";
import type { PublicWidgetVenue } from "@/domain/widget/service";

type Slot = { dateTime: string; serviceId: string; availableCapacity: number };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function localToday(timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
}
function addDaysStr(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function BookingWidget({
  slug,
  source = "WIDGET",
  depositAmountCents = 0,
  initialPromoCode = "",
  lang,
  embed = false,
  paymentStatus,
  preview,
}: {
  slug: string;
  source?: "WIDGET" | "MARKETPLACE";
  depositAmountCents?: number;
  initialPromoCode?: string;
  /** Idioma pedido (?lang=); si no, el por defecto del local. */
  lang?: string;
  /** Dentro de un iframe: sin márgenes externos. */
  embed?: boolean;
  /** Vuelta de Stripe (?payment=success|cancelled). */
  paymentStatus?: string;
  /** Configurador: aplica la configuración en vivo y desactiva el envío. */
  preview?: { config: WidgetConfig; termsText?: string | null };
}) {
  const [venue, setVenue] = useState<PublicWidgetVenue | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [step, setStep] = useState(1);
  const [date, setDate] = useState("");
  const [partySize, setPartySize] = useState(2);
  const [serviceId, setServiceId] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [marketingEmail, setMarketingEmail] = useState(false);
  const [marketingPhone, setMarketingPhone] = useState(false);
  const [waitlist, setWaitlist] = useState<"idle" | "sending" | "done">("idle");
  const [waitlistTime, setWaitlistTime] = useState("");
  const [confirmation, setConfirmation] = useState<{ code: string; dateTime: string; pending: boolean } | null>(null);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    notes: "",
    allergies: "",
    occasion: "",
    promoCode: initialPromoCode.trim().toUpperCase(),
  });
  const [promoMessage, setPromoMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/venues/${slug}/public`)
      .then(async (r) => {
        if (!r.ok) throw new Error("not found");
        return r.json();
      })
      .then((data: { venue: PublicWidgetVenue }) => {
        if (cancelled) return;
        setVenue(data.venue);
        if (data.venue.services[0]) setServiceId(data.venue.services[0].id);
        setPartySize((p) => Math.min(p, data.venue.maxOnlinePartySize));
      })
      .catch(() => !cancelled && setNotFound(true));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Dentro de un iframe (embed.js): avisa al padre de la altura para ajustarlo.
  useEffect(() => {
    if (!embed || typeof window === "undefined" || window.parent === window) return;
    const post = () =>
      window.parent.postMessage({ type: "reservas:height", slug, height: document.documentElement.scrollHeight }, "*");
    const observer = new ResizeObserver(post);
    observer.observe(document.body);
    post();
    return () => observer.disconnect();
  }, [embed, slug]);

  const config: WidgetConfig | null = preview?.config ?? venue?.widget ?? null;
  const language: WidgetLanguage = pickLanguage(lang, config?.defaultLanguage ?? "es");
  const t = widgetStrings(language);
  const locale = WIDGET_LOCALES[language];
  const termsText = preview ? preview.termsText : venue?.termsText;

  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone: venue?.timezone });
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", timeZone: venue?.timezone });

  const guarantee = useMemo(() => {
    if (!venue || !date) return { required: false as const };
    if (source === "MARKETPLACE" && depositAmountCents > 0) return { required: false as const };
    return resolveGuarantee(venue.policy, partySize, date);
  }, [venue, date, partySize, source, depositAmountCents]);

  if (notFound) {
    return <p className="mx-auto max-w-lg p-6 text-center text-sm text-zinc-600">{t.notFound}</p>;
  }
  if (!venue || !config) {
    return (
      <div className="flex min-h-[320px] items-center justify-center text-sm text-zinc-500" aria-busy>
        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> {t.loading}
      </div>
    );
  }

  const today = localToday(venue.timezone);
  const maxDate = addDaysStr(today, venue.maxAdvanceDays);
  const marketplaceDeposit = source === "MARKETPLACE" && depositAmountCents > 0;
  const fontHref = googleFontHref(config.fontFamily);
  const radius = `${config.borderRadius}px`;
  const style = {
    "--w-primary": config.primaryColor,
    "--w-on-primary": config.buttonTextColor,
    "--w-bg": config.backgroundColor,
    "--w-text": config.textColor,
    "--w-radius": radius,
    fontFamily: WIDGET_FONTS[config.fontFamily].css,
    backgroundColor: config.backgroundColor,
    color: config.textColor,
    borderRadius: `calc(${radius} + 6px)`,
  } as React.CSSProperties;

  const inputCls =
    "block h-11 w-full border border-black/15 bg-white/90 px-3 text-sm text-[color:var(--w-text)] outline-none transition focus-visible:border-[color:var(--w-primary)] focus-visible:ring-2 focus-visible:ring-[color:var(--w-primary)]/40 rounded-[var(--w-radius)]";
  const primaryBtn =
    "inline-flex h-11 w-full items-center justify-center gap-2 px-5 text-sm font-semibold text-[color:var(--w-on-primary)] bg-[color:var(--w-primary)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 rounded-[var(--w-radius)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[color:var(--w-primary)]";
  const ghostBtn =
    "inline-flex h-10 items-center justify-center px-4 text-sm font-medium opacity-80 hover:opacity-100 rounded-[var(--w-radius)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--w-primary)]";

  const emailError = touched && !EMAIL_RE.test(form.email) ? t.invalidEmail : null;
  const nameError = touched && !form.firstName.trim() ? t.required : null;
  const phoneError =
    touched && config.phoneRequired && form.phone.replace(/\D/g, "").length < 6
      ? form.phone
        ? t.invalidPhone
        : t.required
      : touched && form.phone && form.phone.replace(/\D/g, "").length < 6
        ? t.invalidPhone
        : null;
  const termsMissing = Boolean(termsText) && !acceptedTerms;
  const privacyMissing = !acceptedPrivacy;

  async function loadSlots() {
    if (!venue) return;
    setLoading(true);
    setError("");
    setWaitlist("idle");
    const params = new URLSearchParams({ slug, date, partySize: String(partySize), all: "1" });
    try {
      const res = await fetch(`/api/availability?${params}`);
      const data = await res.json();
      if (!res.ok) {
        setError(t.genericError);
        return;
      }
      setSlots(data.slots ?? []);
      setStep(2);
    } catch {
      setError(t.genericError);
    } finally {
      setLoading(false);
    }
  }

  async function joinWaitlist() {
    if (!form.firstName.trim() || !EMAIL_RE.test(form.email)) {
      setTouched(true);
      return;
    }
    setWaitlist("sending");
    const res = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        serviceId,
        date,
        partySize,
        firstName: form.firstName,
        lastName: form.lastName || undefined,
        email: form.email,
        phone: form.phone || undefined,
        preferredTime: waitlistTime || undefined,
      }),
    });
    if (res.ok) setWaitlist("done");
    else {
      setWaitlist("idle");
      setError(t.genericError);
    }
  }

  function goTop(url: string) {
    try {
      if (window.top && window.top !== window.self) {
        window.top.location.assign(url);
        return;
      }
    } catch {
      window.open(url, "_blank", "noopener");
      return;
    }
    window.location.assign(url);
  }

  async function submitReservation() {
    if (!selectedSlot || preview) return;
    setTouched(true);
    if (nameError || emailError || phoneError || !form.firstName.trim() || !EMAIL_RE.test(form.email)) return;
    if (config!.phoneRequired && form.phone.replace(/\D/g, "").length < 6) return;
    if (termsMissing || privacyMissing) return;
    setLoading(true);
    setError("");

    const payload = {
      slug,
      serviceId,
      dateTime: selectedSlot,
      partySize,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim() || undefined,
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      notes: form.notes.trim() || undefined,
      allergies: form.allergies.trim() || undefined,
      occasion: form.occasion || undefined,
      promoCode: form.promoCode.trim() || undefined,
      source,
      privacyAccepted: acceptedPrivacy,
      marketingEmail,
      marketingPhone: marketingPhone && Boolean(form.phone.trim()),
    };

    try {
      if (marketplaceDeposit) {
        const res = await fetch("/api/marketplace/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.url) {
          setError(data.error === "STRIPE_NOT_CONFIGURED" ? t.paymentsUnavailable : t.genericError);
          return;
        }
        goTop(data.url);
        return;
      }

      if (guarantee.required) {
        const res = await fetch(`/api/venues/${slug}/guarantee`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, embed, lang: language }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(
            data.error === "SLOT_UNAVAILABLE"
              ? t.slotTaken
              : data.error === "STRIPE_NOT_CONFIGURED"
                ? t.paymentsUnavailable
                : t.genericError,
          );
          return;
        }
        if (data.required && data.url) {
          goTop(data.url);
          return;
        }
      }

      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error === "SLOT_UNAVAILABLE"
            ? t.slotTaken
            : data.error === "PHONE_REQUIRED"
              ? `${t.phone}: ${t.required}`
              : data.error === "PRIVACY_REQUIRED"
                ? t.privacyRequired
                : t.genericError,
        );
        return;
      }
      setConfirmation({
        code: data.reservation.confirmationCode,
        dateTime: data.reservation.dateTime,
        pending: ["PENDING", "GROUP_REQUESTED"].includes(data.reservation.status),
      });
      setStep(4);
    } catch {
      setError(t.genericError);
    } finally {
      setLoading(false);
    }
  }

  async function validatePromo() {
    setPromoMessage("");
    const res = await fetch(
      `/api/venues/${slug}/promo/validate?code=${encodeURIComponent(form.promoCode)}&partySize=${partySize}&date=${date}`,
    );
    const data = await res.json();
    setPromoMessage(data.ok ? `−${formatCents(data.discountCents, venue!.currency, locale)}` : (data.error ?? "—"));
  }

  const partyOptions = Array.from({ length: venue.maxOnlinePartySize }, (_, i) => i + 1);
  const service = venue.services.find((s) => s.id === serviceId);
  const slotGroups = venue.services
    .map((s) => ({ serviceId: s.id, name: s.name, slots: slots.filter((slot) => slot.serviceId === s.id) }))
    .filter((g) => g.slots.length > 0);

  const fieldLabel = (text: string, required: boolean) => (
    <>
      {text}
      {required ? <span aria-hidden> *</span> : <span className="ml-1 text-xs font-normal opacity-60">({t.optional})</span>}
    </>
  );

  return (
    <>
      {fontHref && <link rel="stylesheet" href={fontHref} precedence="default" />}
      <div
        lang={language}
        style={style}
        className={`mx-auto w-full max-w-lg overflow-hidden border border-black/10 ${embed ? "" : "shadow-xl"}`}
      >
        <header className="flex items-center gap-3 px-6 pb-4 pt-6" style={{ borderBottom: `3px solid ${config.primaryColor}` }}>
          {config.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={config.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-[var(--w-radius)] object-cover" />
          )}
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold">{venue.name}</h1>
            <p className="text-sm opacity-70">{t.bookOnline}</p>
          </div>
        </header>

        <div className="space-y-4 px-6 py-5">
          {preview && (
            <p className="rounded-[var(--w-radius)] bg-black/5 px-3 py-2 text-xs opacity-80">{t.previewNote}</p>
          )}
          {config.welcomeMessage && step === 1 && (
            <p className="whitespace-pre-line text-sm leading-relaxed opacity-90">{config.welcomeMessage}</p>
          )}
          {paymentStatus === "success" && step === 1 && (
            <p role="status" className="rounded-[var(--w-radius)] bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {t.paymentSuccess}
            </p>
          )}
          {paymentStatus === "cancelled" && step === 1 && (
            <p role="status" className="rounded-[var(--w-radius)] bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {t.paymentCancelled}
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-[var(--w-radius)] bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-sm font-medium">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4 opacity-60" aria-hidden /> {t.date}
                  </span>
                  <input
                    type="date"
                    className={inputCls}
                    value={date}
                    min={today}
                    max={maxDate}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 opacity-60" aria-hidden /> {t.guests}
                  </span>
                  <select className={inputCls} value={partySize} onChange={(e) => setPartySize(Number(e.target.value))}>
                    {partyOptions.map((n) => (
                      <option key={n} value={n}>
                        {t.guestsCount(n)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="text-xs opacity-70">
                {t.maxOnline(venue.maxOnlinePartySize, venue.phone)} {t.cancellationPolicy(venue.cancellationHours)}
              </p>
              <button type="button" className={primaryBtn} disabled={!date || loading} onClick={loadSlots}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {t.showTimes}
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm">
                <span className="inline-block font-medium first-letter:uppercase">{fmtDate(`${date}T12:00:00Z`)}</span>
                <br />
                <span className="opacity-70">{t.availableFor(partySize)}</span>
              </p>
              {slots.length === 0 ? (
                <div className="space-y-3">
                  <p className="text-sm opacity-80">{t.noAvailability}</p>
                  {venue.waitlistEnabled && waitlist !== "done" && (
                    <div className="space-y-3 rounded-[var(--w-radius)] border border-black/10 p-4">
                      <p className="text-sm font-semibold">{t.waitlistTitle}</p>
                      <p className="text-xs opacity-70">{t.waitlistText}</p>
                      {venue.services.length > 1 && (
                        <select
                          className={inputCls}
                          aria-label={t.service}
                          value={serviceId}
                          onChange={(e) => setServiceId(e.target.value)}
                        >
                          {venue.services.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          className={inputCls}
                          aria-label={t.firstName}
                          placeholder={t.firstName}
                          value={form.firstName}
                          onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                        />
                        <input
                          className={inputCls}
                          type="email"
                          aria-label={t.email}
                          placeholder={t.email}
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                        />
                        <input
                          className={inputCls}
                          type="tel"
                          aria-label={t.phone}
                          placeholder={t.phone}
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        />
                        <input
                          className={inputCls}
                          type="time"
                          aria-label={t.waitlistPreferred}
                          value={waitlistTime}
                          onChange={(e) => setWaitlistTime(e.target.value)}
                        />
                      </div>
                      {(nameError || emailError) && <p className="text-xs text-red-600">{nameError ?? emailError}</p>}
                      <button type="button" className={primaryBtn} disabled={waitlist === "sending" || Boolean(preview)} onClick={joinWaitlist}>
                        {t.waitlistJoin}
                      </button>
                    </div>
                  )}
                  {waitlist === "done" && (
                    <p role="status" className="rounded-[var(--w-radius)] bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                      {t.waitlistDone}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {slotGroups.map((group) => (
                    <section key={group.serviceId} aria-label={group.name}>
                      {slotGroups.length > 1 && (
                        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide opacity-70">{group.name}</h2>
                      )}
                      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5" role="list">
                        {group.slots.map((slot) => (
                          <button
                            key={`${slot.serviceId}-${slot.dateTime}`}
                            type="button"
                            role="listitem"
                            onClick={() => {
                              setServiceId(slot.serviceId);
                              setSelectedSlot(slot.dateTime);
                              setStep(3);
                              setTouched(false);
                            }}
                            className="rounded-[var(--w-radius)] border border-black/15 px-2 py-2.5 text-sm font-semibold tabular-nums transition hover:border-[color:var(--w-primary)] hover:bg-[color:var(--w-primary)] hover:text-[color:var(--w-on-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--w-primary)]"
                          >
                            {fmtTime(slot.dateTime)}
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
              <button type="button" className={ghostBtn} onClick={() => setStep(1)}>
                ← {t.back}
              </button>
            </div>
          )}

          {step === 3 && selectedSlot && (
            <form
              noValidate
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submitReservation();
              }}
            >
              <p className="rounded-[var(--w-radius)] bg-black/5 px-3 py-2 text-sm font-medium">
                <span className="inline-block first-letter:uppercase">{fmtDate(selectedSlot)}</span> · {fmtTime(selectedSlot)} · {t.guestsCount(partySize)}
                {service && venue.services.length > 1 ? ` · ${service.name}` : ""}
              </p>
              {guarantee.required && guarantee.mode === "DEPOSIT" && (
                <p className="rounded-[var(--w-radius)] bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  {t.depositNotice(
                    formatCents(guarantee.amountCents, venue.currency, locale),
                    formatCents(guarantee.perPersonCents, venue.currency, locale),
                  )}
                </p>
              )}
              {guarantee.required && guarantee.mode === "CARD" && (
                <p className="rounded-[var(--w-radius)] bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  {t.cardNotice(formatCents(guarantee.noShowFeeCents, venue.currency, locale))}
                </p>
              )}
              {marketplaceDeposit && (
                <p className="rounded-[var(--w-radius)] bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  {t.depositNotice(
                    formatCents(depositAmountCents, venue.currency, locale),
                    formatCents(Math.round(depositAmountCents / partySize), venue.currency, locale),
                  )}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>{fieldLabel(t.firstName, true)}</span>
                  <input
                    className={inputCls}
                    autoComplete="given-name"
                    required
                    aria-invalid={Boolean(nameError)}
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  />
                  {nameError && <span className="block text-xs text-red-600">{nameError}</span>}
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>{fieldLabel(t.lastName, false)}</span>
                  <input
                    className={inputCls}
                    autoComplete="family-name"
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  />
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>{fieldLabel(t.email, true)}</span>
                  <input
                    className={inputCls}
                    type="email"
                    autoComplete="email"
                    required
                    aria-invalid={Boolean(emailError)}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                  {emailError && <span className="block text-xs text-red-600">{emailError}</span>}
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>{fieldLabel(t.phone, config.phoneRequired)}</span>
                  <input
                    className={inputCls}
                    type="tel"
                    autoComplete="tel"
                    required={config.phoneRequired}
                    aria-invalid={Boolean(phoneError)}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                  {phoneError && <span className="block text-xs text-red-600">{phoneError}</span>}
                </label>
              </div>
              {config.askOccasion && (
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>{fieldLabel(t.occasion, false)}</span>
                  <select className={inputCls} value={form.occasion} onChange={(e) => setForm({ ...form, occasion: e.target.value })}>
                    <option value="">{t.occasionNone}</option>
                    {OCCASION_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {t.occasions[k]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {config.askAllergies && (
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>{fieldLabel(t.allergies, false)}</span>
                  <input
                    className={inputCls}
                    maxLength={500}
                    value={form.allergies}
                    onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                  />
                </label>
              )}
              {config.askNotes && (
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>{fieldLabel(t.notes, false)}</span>
                  <textarea
                    className={`${inputCls} h-20 py-2`}
                    maxLength={500}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                </label>
              )}
              {config.askPromoCode && (
                <div className="space-y-1.5 text-sm font-medium">
                  <label htmlFor="w-promo">{fieldLabel(t.promoCode, false)}</label>
                  <div className="flex gap-2">
                    <input
                      id="w-promo"
                      className={inputCls}
                      value={form.promoCode}
                      onChange={(e) => setForm({ ...form, promoCode: e.target.value })}
                    />
                    <button
                      type="button"
                      className="h-11 shrink-0 rounded-[var(--w-radius)] border border-black/15 px-4 text-sm font-medium"
                      disabled={!form.promoCode || Boolean(preview)}
                      onClick={validatePromo}
                    >
                      {t.validate}
                    </button>
                  </div>
                  {promoMessage && (
                    <p className="text-xs font-normal" aria-live="polite">
                      {promoMessage}
                    </p>
                  )}
                </div>
              )}
              {termsText && (
                <div className="space-y-2 rounded-[var(--w-radius)] border border-black/10 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{t.termsTitle}</p>
                  <p className="max-h-32 overflow-y-auto whitespace-pre-line text-xs leading-relaxed opacity-90">{termsText}</p>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4"
                      style={{ accentColor: config.primaryColor }}
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                    />
                    {t.acceptTerms}
                  </label>
                  {touched && termsMissing && <p className="text-xs text-red-600">{t.required}</p>}
                </div>
              )}
              <div className="space-y-2.5 rounded-[var(--w-radius)] border border-black/10 p-3 text-sm">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ accentColor: config.primaryColor }}
                    checked={acceptedPrivacy}
                    aria-invalid={touched && privacyMissing}
                    onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                  />
                  <span>
                    {t.acceptPrivacy}{" "}
                    <a
                      href={`${language === "ca" ? "" : `/${language}`}/privacidad?local=${encodeURIComponent(slug)}`}
                      target="_blank"
                      rel="noopener"
                      className="font-medium underline underline-offset-2"
                    >
                      {t.privacyPolicy}
                    </a>
                    <span aria-hidden> *</span>
                  </span>
                </label>
                {touched && privacyMissing && <p className="text-xs text-red-600">{t.privacyRequired}</p>}
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ accentColor: config.primaryColor }}
                    checked={marketingEmail}
                    onChange={(e) => setMarketingEmail(e.target.checked)}
                  />
                  <span>{t.marketingEmail(venue.name)}</span>
                </label>
                {form.phone.trim() && (
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ accentColor: config.primaryColor }}
                      checked={marketingPhone}
                      onChange={(e) => setMarketingPhone(e.target.checked)}
                    />
                    <span>{t.marketingPhone(venue.name)}</span>
                  </label>
                )}
                <p className="text-xs opacity-60">{t.marketingNote}</p>
              </div>
              <p className="text-xs opacity-70">{t.cancellationPolicy(venue.cancellationHours)}</p>
              <button type="submit" className={primaryBtn} disabled={loading || Boolean(preview)}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {marketplaceDeposit || (guarantee.required && guarantee.mode === "DEPOSIT")
                  ? t.continueToPayment
                  : guarantee.required && guarantee.mode === "CARD"
                    ? t.saveCardAndBook
                    : t.confirm}
              </button>
              <button type="button" className={ghostBtn} onClick={() => setStep(2)}>
                ← {t.back}
              </button>
            </form>
          )}

          {step === 4 && confirmation && (
            <div className="space-y-3 py-4 text-center" role="status">
              <p className="text-lg font-semibold text-emerald-700">{confirmation.pending ? t.requested : t.confirmed}</p>
              <p className="text-sm first-letter:uppercase">
                {fmtDate(confirmation.dateTime)} · {fmtTime(confirmation.dateTime)}
              </p>
              <p className="text-sm">
                {t.code}: <strong>{confirmation.code}</strong>
              </p>
              <p className="text-xs opacity-70">{confirmation.pending ? t.requestedEmail : t.confirmedEmail}</p>
            </div>
          )}
        </div>
      </div>
      {venue.agentChatEnabled && !preview && (
        <AgentChatPanel slug={venue.slug} venueName={venue.name} primaryColor={config.primaryColor} />
      )}
    </>
  );
}
