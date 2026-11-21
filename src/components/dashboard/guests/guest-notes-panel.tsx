"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pin, PinOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addGuestNoteAction, deleteNoteAction, setNotePinnedAction } from "@/app/actions/guest-crm";
import { cn } from "@/lib/utils";

export type NoteView = {
  id: string;
  body: string;
  pinned: boolean;
  createdAt: string;
  authorName: string | null;
};

export function GuestNotesPanel({
  guestId,
  notes,
  canManage,
  disabled = false,
  timezone,
}: {
  guestId: string;
  notes: NoteView[];
  canManage: boolean;
  disabled?: boolean;
  timezone: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const fmt = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: timezone });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setError("");
    startTransition(async () => {
      const res = await addGuestNoteAction(guestId, text, pinned);
      if (!res.ok) return setError(res.error);
      setBody("");
      setPinned(false);
      router.refresh();
    });
  }

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError("");
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Error");
      else router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {!disabled && (
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor="new-note" className="sr-only">
            Nueva nota interna
          </label>
          <textarea
            id="new-note"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={2}
            maxLength={2000}
            placeholder="Escribe una nota para el equipo: gustos, incidencias, cómo le gusta que le atiendan…"
            className="w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm placeholder:text-[var(--muted-2)] focus-visible:border-[var(--teal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
              Fijar (se verá como aviso en la reserva y en la vista Host)
            </label>
            <Button type="submit" size="sm" disabled={pending || !body.trim()}>
              {pending ? "Guardando…" : "Añadir nota"}
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {notes.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Sin notas todavía.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((n) => (
            <li
              key={n.id}
              className={cn(
                "group rounded-xl border p-3 text-sm",
                n.pinned ? "border-amber-200 bg-amber-50/60" : "border-[var(--line)]",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="whitespace-pre-wrap break-words text-[var(--text)]">
                  {n.pinned && <Pin className="mr-1 inline h-3.5 w-3.5 text-amber-600" aria-label="Fijada" />}
                  {n.body}
                </p>
                {canManage && !disabled && (
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => setNotePinnedAction(n.id, !n.pinned))}
                      className="rounded-lg p-1.5 text-[var(--muted-2)] hover:bg-[var(--bg-2)] hover:text-[var(--ink)]"
                      aria-label={n.pinned ? "Desfijar nota" : "Fijar nota"}
                      title={n.pinned ? "Desfijar" : "Fijar"}
                    >
                      {n.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        if (window.confirm("¿Borrar esta nota?")) run(() => deleteNoteAction(n.id));
                      }}
                      className="rounded-lg p-1.5 text-[var(--muted-2)] hover:bg-red-50 hover:text-red-600"
                      aria-label="Borrar nota"
                      title="Borrar"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--muted-2)]">
                {fmt.format(new Date(n.createdAt))}
                {n.authorName ? ` · ${n.authorName}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
