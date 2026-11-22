import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/ui/wordmark";
import { SignupForm } from "@/components/auth/signup-form";
import { LanguageSwitcher } from "@/components/site/language-switcher";
import { signupStrings } from "@/content/signup";
import { isSiteLocale, localePath, type SiteLocale } from "@/lib/i18n/site";

/** Alta de restaurante. Idioma por ?lang=ca|es|en (por defecto, castellano). */

type Props = { searchParams: Promise<{ lang?: string | string[] }> };

function pickLang(value: unknown): SiteLocale {
  return isSiteLocale(value) ? value : "es";
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const lang = pickLang((await searchParams).lang);
  return { title: signupStrings(lang).metaTitle };
}

export default async function SignupPage({ searchParams }: Props) {
  const lang = pickLang((await searchParams).lang);
  const t = signupStrings(lang);

  return (
    <main lang={lang} className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="animate-rise w-full max-w-md">
        <div className="mb-8 flex items-center justify-between gap-3">
          <Link href={localePath(lang)} className="inline-block">
            <Wordmark />
          </Link>
          <SignupLanguageSwitcher lang={lang} />
        </div>
        <div
          className="shadow-soft rounded-3xl px-6 py-8 sm:px-8"
          style={{
            backgroundColor: "var(--surface)",
            border: "1px solid var(--line)",
          }}
        >
          <h1 className="font-display text-2xl font-semibold" style={{ color: "var(--ink)" }}>
            {t.title}
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
            {t.subtitle}
          </p>
          <SignupForm lang={lang} t={t} />
          <p className="mt-5 text-center text-sm" style={{ color: "var(--muted)" }}>
            {t.haveAccount}{" "}
            <Link href="/login" className="font-semibold" style={{ color: "var(--ink)" }}>
              {t.login}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

/** Mismo selector que la web pública, pero cambiando ?lang= en /signup. */
function SignupLanguageSwitcher({ lang }: { lang: SiteLocale }) {
  return (
    <LanguageSwitcher
      lang={lang}
      label="Idioma / Language"
      hrefFor={(l) => `/signup?lang=${l}`}
    />
  );
}
