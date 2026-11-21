"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createStaffReservationAction,
  staffSlotsAction,
} from "@/app/actions/guest-crm";
import { Modal } from "./modal";
import { cn } from "@/lib/utils";

type Slot = { dateTime: string; serviceId: string; serviceName: string };

export type ReservationPrefill = {
  guestId?: string;
  guestName?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
};

function todayIn(timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(
    new Date(),
  );
}

/**
 * Alta rápida de reserva por el equipo (teléfono o sin reserva) desde el CRM:
 * cliente existente (`guestId`) o datos nuevos. Muestra las horas libres del
 * día agrupadas por servicio.
 */
export function NewReservationDialog({
  open,
  onClose,
  prefill,
  timezone,
}: {
  open: boolean;
  onClose: () => void;
  prefill: ReservationPrefill;
  timezone: string;
}) {
  return (
    <Modal open={open} title="Nueva reserva" onClose={onClose} wide>
      {/* El formulario solo existe mientras el diálogo está abierto: estado limpio en cada apertura. */}
      {open && (
        <NewReservationForm
          onClose={onClose}
          prefill={prefill}
          timezone={timezone}
        />
      )}
    </Modal>
  );
}

function NewReservationForm({
  onClose,
  prefill,
  timezone,
}: {
  onClose: () => void;
  prefill: ReservationPrefill;
  timezone: string;
}) {
  const router = useRouter();
  const [date, setDate] = useState(() => todayIn(timezone));
  const [partySize, setPartySize] = useState(2);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [source, setSource] = useState<"PHONE" | "WALK_IN">("PHONE");
  const [notes, setNotes] = useState("");
  const [guest, setGuest] = useState({
    firstName: prefill.firstName ?? "",
    lastName: prefill.lastName ?? "",
    phone: prefill.phone ?? "",
    email: prefill.email ?? "",
  });
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const reqId = useRef(0);

  const fetchSlots = useCallback(async (d: string, pax: number) => {
    const id = ++reqId.current;
    const res = await staffSlotsAction(d, pax);
    if (id !== reqId.current) return;
    setSlots(res.ok ? (res.data ?? []) : []);
    setError(res.ok ? "" : res.error);
  }, []);

  useEffect(() => {
    void fetchSlots(date, partySize);
    // Solo la carga inicial; los cambios se piden desde los manejadores.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeQuery(d: string, pax: number) {
    setDate(d);
    setPartySize(pax);
    setSlot(null);
    setSlots(null);
    void fetchSlots(d, pax);
  }
  const loading = slots === null;

  const timeFmt = new Intl.DateTimeFormat("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });
  const byService = new Map<string, Slot[]>();
  for (const s of slots ?? []) {
    const list = byService.get(s.serviceName) ?? [];
    list.push(s);
    byService.set(s.serviceName, list);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slot) return setError("Elige una hora");
    setError("");
    startTransition(async () => {
      const res = await createStaffReservationAction({
        guestId: prefill.guestId,
        ...(prefill.guestId ? {} : guest),
        serviceId: slot.serviceId,
        dateTime: slot.dateTime,
        partySize,
        notes,
        source,
      });
      if (!res.ok || !res.data)
        return setError(res.ok ? "No se pudo crear" : res.error);
      onClose();
      router.push(`/dashboard/reservations/${res.data.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {prefill.guestId ? (
        <p className="text-sm text-[var(--muted)]">
          Cliente:{" "}
          <strong className="text-[var(--ink)]">{prefill.guestName}</strong>
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="nr-first" className="text-sm font-medium">
              Nombre *
            </label>
            <Input
              id="nr-first"
              required
              value={guest.firstName}
              onChange={(e) =>
                setGuest({ ...guest, firstName: e.target.value })
              }
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="nr-last" className="text-sm font-medium">
              Apellidos
            </label>
            <Input
              id="nr-last"
              value={guest.lastName}
              onChange={(e) => setGuest({ ...guest, lastName: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="nr-phone" className="text-sm font-medium">
              Teléfono
            </label>
            <Input
              id="nr-phone"
              type="tel"
              value={guest.phone}
              onChange={(e) => setGuest({ ...guest, phone: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="nr-email" className="text-sm font-medium">
              Email
            </label>
            <Input
              id="nr-email"
              type="email"
              value={guest.email}
              onChange={(e) => setGuest({ ...guest, email: e.target.value })}
            />
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label htmlFor="nr-date" className="text-sm font-medium">
            Fecha
          </label>
          <Input
            id="nr-date"
            type="date"
            required
            value={date}
            onChange={(e) =>
              e.target.value && changeQuery(e.target.value, partySize)
            }
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="nr-pax" className="text-sm font-medium">
            Comensales
          </label>
          <Input
            id="nr-pax"
            type="number"
            min={1}
            max={50}
            value={partySize}
            onChange={(e) =>
              changeQuery(
                date,
                Math.max(1, Math.min(50, Number(e.target.value) || 1)),
              )
            }
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="nr-source" className="text-sm font-medium">
            Origen
          </label>
          <select
            id="nr-source"
            value={source}
            onChange={(e) => setSource(e.target.value as "PHONE" | "WALK_IN")}
            className="block h-11 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="PHONE">Teléfono</option>
            <option value="WALK_IN">Sin reserva (walk-in)</option>
          </select>
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Hora</legend>
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-[var(--muted)]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Buscando
            horas libres…
          </p>
        ) : byService.size === 0 ? (
          <p className="rounded-xl bg-[var(--bg-2)] p-3 text-sm text-[var(--muted)]">
            No hay horas libres ese día para {partySize}{" "}
            {partySize === 1 ? "persona" : "personas"}.
          </p>
        ) : (
          <div className="space-y-3">
            {[...byService.entries()].map(([name, list]) => (
              <div key={name}>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted-2)]">
                  {name}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {list.map((s) => {
                    const active =
                      slot?.dateTime === s.dateTime &&
                      slot.serviceId === s.serviceId;
                    return (
                      <button
                        key={`${s.serviceId}-${s.dateTime}`}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSlot(s)}
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-sm tabular-nums transition-colors",
                          active
                            ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                            : "border-[var(--line-strong)] hover:border-[var(--teal)]",
                        )}
                      >
                        {timeFmt.format(new Date(s.dateTime))}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </fieldset>

      <div className="space-y-1">
        <label htmlFor="nr-notes" className="text-sm font-medium">
          Notas de la reserva
        </label>
        <Input
          id="nr-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={500}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending || !slot}>
          <CalendarPlus className="h-4 w-4" aria-hidden />
          {pending ? "Creando…" : "Crear reserva"}
        </Button>
      </div>
    </form>
  );
}

/** Botón + diálogo (para la ficha del cliente). */
export function NewReservationButton({
  prefill,
  timezone,
  variant = "default",
}: {
  prefill: ReservationPrefill;
  timezone: string;
  variant?: "default" | "outline";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant={variant}
        onClick={() => setOpen(true)}
      >
        <CalendarPlus className="h-4 w-4" aria-hidden />
        Nueva reserva
      </Button>
      <NewReservationDialog
        open={open}
        onClose={() => setOpen(false)}
        prefill={prefill}
        timezone={timezone}
      />
    </>
  );
}
