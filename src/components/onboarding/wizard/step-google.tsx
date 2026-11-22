"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Loader2, MapPin, PenLine, Search, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/settings/form-kit";
import { cn } from "@/lib/utils";
import type { WizardData } from "@/domain/onboarding/onboarding-service";
import type { PlaceSuggestion } from "@/lib/google-places";
import {
  importPlaceAction,
  saveManualBasicsAction,
  searchPlacesAction,
  type WizardResult,
} from "@/app/actions/onboarding";
import { Card, ErrorBox, StepFooter, StepHeader } from "./shared";

function newSessionToken() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function StepGoogle({
  data,
  placesEnabled,
  userName,
  onSaved,
}: {
  data: WizardData | null;
  placesEnabled: boolean;
  userName: string;
  onSaved: (result: WizardResult) => string | null;
}) {
  const venueId = data?.venue.id ?? null;
  const [mode, setMode] = useState<"search" | "manual">(placesEnabled ? "search" : "manual");
  const [error, setError] = useState<string | null>(null);

  const greeting = userName ? `¡Hola, ${userName}!` : "¡Bienvenido!";

  return (
    <div className="mx-auto max-w-2xl">
      <StepHeader
        eyebrow={`Paso 1 de 6 · ${greeting}`}
        title={placesEnabled ? "Busca tu restaurante en Google" : "Cuéntanos cómo se llama tu restaurante"}
        description={
          placesEnabled
            ? "Traemos tu dirección, teléfono, fotos y horarios de Google para que no tengas que escribirlos. En 5 minutos tendrás tu widget de reservas funcionando."
            : "En 5 minutos tendrás tu widget de reservas funcionando. Empezamos por lo básico: luego revisaremos horarios, sala y reglas."
        }
      />

      {!placesEnabled && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] px-4 py-3 text-sm text-[var(--text)]">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--teal-deep)]" aria-hidden />
          <p>
            <span className="font-semibold text-[var(--ink)]">Importar desde Google estará disponible muy pronto.</span>{" "}
            Mientras tanto, el alta manual te lleva un minuto y podrás completar la ficha cuando quieras.
          </p>
        </div>
      )}

      {mode === "search" && placesEnabled ? (
        <GoogleSearch
          venueId={venueId}
          initialQuery={data?.venue.name ?? ""}
          onSaved={onSaved}
          onManual={() => setMode("manual")}
          setError={setError}
          error={error}
        />
      ) : (
        <ManualForm
          data={data}
          onSaved={onSaved}
          onSearch={placesEnabled ? () => setMode("search") : undefined}
        />
      )}
    </div>
  );
}

function GoogleSearch({
  venueId,
  initialQuery,
  onSaved,
  onManual,
  error,
  setError,
}: {
  venueId: string | null;
  initialQuery: string;
  onSaved: (result: WizardResult) => string | null;
  onManual: () => void;
  error: string | null;
  setError: (e: string | null) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [importing, setImporting] = useState<PlaceSuggestion | null>(null);
  const [, startTransition] = useTransition();
  const sessionToken = useRef(newSessionToken());
  const listId = useId();
  const requestId = useRef(0);

  useEffect(() => {
    const q = query.trim();
    const id = ++requestId.current;
    if (q.length < 2) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await searchPlacesAction(q, sessionToken.current);
        if (id !== requestId.current) return;
        setSuggestions(r.suggestions);
        setActive(r.suggestions.length ? 0 : -1);
        setOpen(true);
      } finally {
        if (id === requestId.current) setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const visible = query.trim().length >= 2 ? suggestions : [];

  function choose(s: PlaceSuggestion) {
    setOpen(false);
    setImporting(s);
    setError(null);
    startTransition(async () => {
      const result = await importPlaceAction(venueId, s.placeId, sessionToken.current);
      sessionToken.current = newSessionToken();
      const problem = onSaved(result);
      if (problem) {
        setError(problem);
        setImporting(null);
      }
    });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || visible.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % visible.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + visible.length) % visible.length);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      choose(visible[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  if (importing) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-3 py-8 text-center" role="status" aria-live="polite">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--teal-deep)]" aria-hidden />
          <p className="font-display text-lg font-semibold text-[var(--ink)]">Importando {importing.mainText}…</p>
          <p className="max-w-sm text-sm text-[var(--muted)]">
            Copiamos tus datos, fotos y horarios de Google y te proponemos los turnos de comida y cena.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <label htmlFor={`${listId}-input`} className="block text-sm font-medium text-[var(--ink)]">
        Nombre de tu restaurante y ciudad
      </label>
      <div className="relative mt-1.5">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-2)]" aria-hidden />
        <Input
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={open && visible.length > 0}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-opt-${active}` : undefined}
          autoComplete="off"
          autoFocus
          placeholder="Ej.: Casa Lucio Madrid"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (visible.length) setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className="h-12 pl-10 text-base"
        />
        {searching && (
          <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--muted-2)]" aria-hidden />
        )}
        {open && query.trim().length >= 2 && !searching && (
          <ul
            id={`${listId}-list`}
            role="listbox"
            aria-label="Resultados de Google"
            className="absolute left-0 right-0 top-full z-20 mt-2 max-h-80 overflow-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-soft"
          >
            {suggestions.length === 0 ? (
              <li className="px-3 py-3 text-sm text-[var(--muted)]">
                No encontramos ese nombre en Google. Prueba con la ciudad o{" "}
                <button type="button" className="font-semibold text-[var(--teal-deep)] underline" onClick={onManual}>
                  dalo de alta a mano
                </button>
                .
              </li>
            ) : (
              suggestions.map((s, i) => (
                <li
                  key={s.placeId}
                  id={`${listId}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(s)}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5",
                    i === active ? "bg-[var(--teal-soft)]" : "hover:bg-[var(--bg-2)]",
                  )}
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--teal-deep)]" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[var(--ink)]">{s.mainText}</span>
                    <span className="block truncate text-xs text-[var(--muted)]">{s.secondaryText}</span>
                  </span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      <p className="mt-2 text-xs text-[var(--muted)]">Resultados de Google Maps. Solo usamos los datos públicos de tu ficha.</p>
      <div className="mt-4">
        <ErrorBox message={error} />
      </div>
      <div className="mt-5 border-t border-[var(--line)] pt-4">
        <button
          type="button"
          onClick={onManual}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--teal-deep)] underline-offset-4 hover:underline"
        >
          <PenLine className="h-4 w-4" aria-hidden />
          ¿No aparece o aún no está en Google? Dalo de alta a mano
        </button>
      </div>
    </Card>
  );
}

function ManualForm({
  data,
  onSaved,
  onSearch,
}: {
  data: WizardData | null;
  onSaved: (result: WizardResult) => string | null;
  onSearch?: () => void;
}) {
  const v = data?.venue;
  const [values, setValues] = useState({
    name: v?.name ?? "",
    address: v?.address ?? "",
    city: v?.city ?? "",
    postalCode: v?.postalCode ?? "",
    phone: v?.phone ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((s) => ({ ...s, [k]: e.target.value }));

  function submit() {
    if (values.name.trim().length < 2) {
      setError("Escribe el nombre de tu restaurante.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await saveManualBasicsAction(data?.venue.id ?? null, values);
      const problem = onSaved(result);
      if (problem) setError(problem);
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      noValidate
    >
      <Card
        title="Datos básicos"
        description="Lo que verán tus clientes en la página de reservas. Todo se puede cambiar después."
        actions={
          onSearch ? (
            <Button type="button" variant="outline" size="sm" onClick={onSearch}>
              <Search className="h-3.5 w-3.5" aria-hidden />
              Buscar en Google
            </Button>
          ) : undefined
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre del restaurante" className="sm:col-span-2">
            {(p) => <Input {...p} value={values.name} onChange={set("name")} autoFocus required maxLength={80} placeholder="Ej.: Taberna El Rincón" />}
          </Field>
          <Field label="Dirección" className="sm:col-span-2">
            {(p) => <Input {...p} value={values.address} onChange={set("address")} autoComplete="street-address" placeholder="Calle, número" maxLength={200} />}
          </Field>
          <Field label="Ciudad">
            {(p) => <Input {...p} value={values.city} onChange={set("city")} autoComplete="address-level2" maxLength={80} />}
          </Field>
          <Field label="Código postal">
            {(p) => <Input {...p} value={values.postalCode} onChange={set("postalCode")} autoComplete="postal-code" inputMode="numeric" maxLength={10} />}
          </Field>
          <Field label="Teléfono de reservas" hint="Se muestra en el widget por si el cliente prefiere llamar." className="sm:col-span-2">
            {(p) => <Input {...p} type="tel" value={values.phone} onChange={set("phone")} autoComplete="tel" maxLength={30} />}
          </Field>
        </div>
      </Card>
      <button type="submit" className="sr-only" tabIndex={-1}>
        Continuar
      </button>
      <StepFooter onNext={submit} pending={pending} error={error} nextLabel={data ? "Guardar y continuar" : "Crear mi restaurante"} />
    </form>
  );
}
