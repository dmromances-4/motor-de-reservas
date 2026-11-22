"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { submitContactAction, type ContactFormState } from "@/app/actions/contact";
import type { SiteDictionary } from "@/content/site";
import { localePath, type SiteLocale } from "@/lib/i18n/site";
import type { ContactField } from "@/domain/contact/contact-service";

const inputCls =
  "block w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-[15px] text-[var(--ink)] placeholder:text-[var(--muted-2)] focus:border-[var(--teal-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--teal)]/40 aria-[invalid=true]:border-red-500";

export function ContactForm({ lang, t }: { lang: SiteLocale; t: SiteDictionary["contact"] }) {
  const [state, action, pending] = useActionState<ContactFormState, FormData>(submitContactAction, null);
  const statusRef = useRef<HTMLDivElement>(null);

  const invalid = new Set<ContactField>(state && !state.ok && state.error === "validation" ? state.fields : []);

  useEffect(() => {
    if (state) statusRef.current?.focus();
  }, [state]);

  if (state?.ok) {
    return (
      <div
        ref={statusRef}
        tabIndex={-1}
        role="status"
        className="flex flex-col items-start gap-3 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 focus:outline-none"
      >
        <CheckCircle2 aria-hidden className="h-8 w-8 text-[var(--teal-deep)]" />
        <h3 className="font-display text-xl font-semibold text-[var(--ink)]">{t.successTitle}</h3>
        <p className="text-[var(--muted)]">{t.success}</p>
      </div>
    );
  }

  const globalError =
    state && !state.ok
      ? state.error === "rate_limited"
        ? t.errors.rateLimited
        : state.error === "send_failed"
          ? t.errors.generic
          : null
      : null;

  const field = (name: ContactField, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, optional = false) => (
    <div className="space-y-1.5">
      <label htmlFor={`contact-${name}`} className="text-sm font-medium text-[var(--ink)]">
        {label}
        {optional && <span className="font-normal text-[var(--muted)]"> ({t.optional})</span>}
      </label>
      <input
        id={`contact-${name}`}
        name={name}
        className={inputCls}
        aria-invalid={invalid.has(name) || undefined}
        aria-describedby={invalid.has(name) ? `contact-${name}-error` : undefined}
        {...props}
      />
      {invalid.has(name) && (
        <p id={`contact-${name}-error`} className="text-sm text-red-700">
          {t.errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <form
      // onSubmit en vez de action={…}: así React no vacía el formulario cuando
      // el servidor devuelve errores de validación.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      noValidate
      className="relative space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-8">
      <input type="hidden" name="lang" value={lang} />
      {/* Honeypot: invisible para personas, los bots lo rellenan. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contact-website">{t.honeypot}</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div ref={statusRef} tabIndex={-1} aria-live="polite" className="focus:outline-none">
        {globalError && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {globalError}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", t.name, { autoComplete: "name", required: true, maxLength: 100 })}
        {field("venue", t.venue, { autoComplete: "organization", required: true, maxLength: 120 })}
        {field("email", t.email, { type: "email", autoComplete: "email", required: true, maxLength: 200 })}
        {field("phone", t.phone, { type: "tel", autoComplete: "tel", maxLength: 30 }, true)}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="contact-message" className="text-sm font-medium text-[var(--ink)]">
          {t.message}
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={5}
          required
          maxLength={4000}
          placeholder={t.messagePlaceholder}
          className={inputCls}
          aria-invalid={invalid.has("message") || undefined}
          aria-describedby={invalid.has("message") ? "contact-message-error" : undefined}
        />
        {invalid.has("message") && (
          <p id="contact-message-error" className="text-sm text-red-700">
            {t.errors.message}
          </p>
        )}
      </div>
      <p className="text-xs text-[var(--muted)]">
        {t.privacy}{" "}
        <Link href={localePath(lang, "/privacidad")} className="font-medium text-[var(--ink)] underline underline-offset-2">
          {t.privacyLink}
        </Link>
        .
      </p>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--ink)] px-8 text-base font-semibold text-white transition-colors hover:bg-[var(--ink-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] focus-visible:ring-offset-2 disabled:opacity-70 sm:w-auto"
      >
        {pending && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}
        {pending ? t.sending : t.submit}
      </button>
    </form>
  );
}
