"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  CalendarPlus,
  Crown,
  Loader2,
  Search,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import {
  bookingContextAction,
  quickSearchGuestsAction,
} from "@/app/actions/guest-crm";
import type { QuickSearchResult } from "@/domain/crm/crm-service";
import {
  NewReservationDialog,
  type ReservationPrefill,
} from "./new-reservation-dialog";
import { GuestAvatar } from "./guest-avatar";
import { cn } from "@/lib/utils";
import { prefillFromQuery } from "@/domain/crm/quick-search";

type Row = { type: "guest"; guest: QuickSearchResult } | { type: "create" };

/**
 * Búsqueda global de clientes (Ctrl/Cmd+K) desde cualquier pantalla del panel:
 * Enter abre la ficha; el botón de calendario (o Mayús+Enter) crea una reserva.
 */
export function GuestQuickSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<QuickSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const [booking, setBooking] = useState<ReservationPrefill | null>(null);
  const [timezone, setTimezone] = useState("Europe/Madrid");
  const inputRef = useRef<HTMLInputElement>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
      void bookingContextAction().then(
        (r) => r.ok && r.data && setTimezone(r.data.timezone),
      );
    }
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    const id = ++reqId.current;
    if (term.length < 2) {
      const t = setTimeout(() => {
        if (id === reqId.current) {
          setResults([]);
          setLoading(false);
        }
      }, 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(async () => {
      setLoading(true);
      const res = await quickSearchGuestsAction(term);
      if (id !== reqId.current) return;
      setLoading(false);
      setResults(res.ok ? (res.data ?? []) : []);
      setActive(0);
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const rows: Row[] = [
    ...results.map((guest) => ({ type: "guest" as const, guest })),
    ...(q.trim().length >= 2 ? [{ type: "create" as const }] : []),
  ];

  function close() {
    setOpen(false);
    setQ("");
    setResults([]);
  }

  function openGuest(id: string) {
    close();
    router.push(`/dashboard/guests/${id}`);
  }

  function book(row: Row) {
    const prefill: ReservationPrefill =
      row.type === "guest"
        ? { guestId: row.guest.id, guestName: row.guest.name }
        : prefillFromQuery(q);
    close();
    setBooking(prefill);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return close();
    if (!rows.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const row = rows[active];
      if (!row) return;
      if (row.type === "create" || e.shiftKey) book(row);
      else openGuest(row.guest.id);
    }
  }

  const dateFmt = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium" });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 items-center gap-2 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--muted)] transition-colors hover:border-[var(--teal)] hover:text-[var(--ink)]"
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">Buscar cliente</span>
        <kbd className="hidden rounded border border-[var(--line)] bg-[var(--bg-2)] px-1.5 font-sans text-[0.65rem] text-[var(--muted-2)] md:inline">
          Ctrl K
        </kbd>
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[10vh]"
            onMouseDown={(e) => e.target === e.currentTarget && close()}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Buscar cliente"
              className="w-full max-w-xl overflow-hidden rounded-2xl bg-[var(--surface)] shadow-xl"
            >
              <div className="flex items-center gap-3 border-b border-[var(--line)] px-4">
                <Search
                  className="h-5 w-5 shrink-0 text-[var(--muted-2)]"
                  aria-hidden
                />
                <input
                  ref={inputRef}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="Nombre, teléfono o email…"
                  className="h-14 w-full bg-transparent text-base outline-none placeholder:text-[var(--muted-2)]"
                  role="combobox"
                  aria-expanded={rows.length > 0}
                  aria-controls="guest-search-results"
                  aria-activedescendant={
                    rows.length ? `gqs-${active}` : undefined
                  }
                  aria-autocomplete="list"
                />
                {loading && (
                  <Loader2
                    className="h-4 w-4 shrink-0 animate-spin text-[var(--muted-2)]"
                    aria-hidden
                  />
                )}
              </div>
              <ul
                id="guest-search-results"
                role="listbox"
                className="max-h-[60vh] overflow-y-auto p-2"
              >
                {q.trim().length < 2 && (
                  <li className="px-3 py-6 text-center text-sm text-[var(--muted)]">
                    Escribe al menos 2 letras o cifras.{" "}
                    <span className="hidden sm:inline">
                      ↑↓ para moverte, Enter abre la ficha, Mayús+Enter reserva.
                    </span>
                  </li>
                )}
                {q.trim().length >= 2 && !loading && results.length === 0 && (
                  <li className="px-3 pb-1 pt-3 text-sm text-[var(--muted)]">
                    Ningún cliente coincide.
                  </li>
                )}
                {rows.map((row, i) =>
                  row.type === "guest" ? (
                    <li
                      key={row.guest.id}
                      id={`gqs-${i}`}
                      role="option"
                      aria-selected={i === active}
                      onMouseEnter={() => setActive(i)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2",
                        i === active && "bg-[var(--bg-2)]",
                      )}
                      onClick={() => openGuest(row.guest.id)}
                    >
                      <GuestAvatar
                        id={row.guest.id}
                        firstName={row.guest.name}
                        size="sm"
                        vip={row.guest.isVip}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-sm font-medium text-[var(--ink)]">
                          {row.guest.name}
                          {row.guest.isVip && (
                            <Crown
                              className="h-3.5 w-3.5 text-violet-600"
                              aria-label="VIP"
                            />
                          )}
                          {row.guest.hasAllergies && (
                            <ShieldAlert
                              className="h-3.5 w-3.5 text-red-600"
                              aria-label="Tiene alergias"
                            />
                          )}
                        </p>
                        <p className="truncate text-xs text-[var(--muted)]">
                          {[
                            row.guest.phone,
                            row.guest.email?.endsWith(".local")
                              ? null
                              : row.guest.email,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Sin contacto"}
                          {" · "}
                          {row.guest.visits}{" "}
                          {row.guest.visits === 1 ? "visita" : "visitas"}
                          {row.guest.lastVisitAt
                            ? ` · última ${dateFmt.format(new Date(row.guest.lastVisitAt))}`
                            : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          book(row);
                        }}
                        className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--teal-deep)]"
                        aria-label={`Nueva reserva para ${row.guest.name}`}
                        title="Nueva reserva"
                      >
                        <CalendarPlus className="h-4 w-4" />
                      </button>
                    </li>
                  ) : (
                    <li
                      key="create"
                      id={`gqs-${i}`}
                      role="option"
                      aria-selected={i === active}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => book(row)}
                      className={cn(
                        "mt-1 flex cursor-pointer items-center gap-3 rounded-xl border-t border-[var(--line)] px-3 py-2.5 text-sm",
                        i === active && "bg-[var(--bg-2)]",
                      )}
                    >
                      <UserPlus
                        className="h-4 w-4 text-[var(--teal-deep)]"
                        aria-hidden
                      />
                      <span>
                        Crear reserva para <strong>«{q.trim()}»</strong>
                      </span>
                    </li>
                  ),
                )}
              </ul>
            </div>
          </div>,
          document.body,
        )}

      <NewReservationDialog
        open={booking !== null}
        onClose={() => setBooking(null)}
        prefill={booking ?? {}}
        timezone={timezone}
      />
    </>
  );
}
