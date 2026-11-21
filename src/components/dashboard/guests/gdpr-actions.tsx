"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { anonymizeGuestAction } from "@/app/actions/guest-crm";
import { Modal } from "./modal";

/** RGPD: exportar datos (JSON) y derecho al olvido. Solo MANAGER/OWNER. */
export function GdprActions({
  guestId,
  guestName,
  anonymized,
}: {
  guestId: string;
  guestName: string;
  anonymized: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function anonymize() {
    setError("");
    startTransition(async () => {
      const res = await anonymizeGuestAction(guestId, confirm);
      if (!res.ok) return setError(res.error);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild size="sm" variant="outline">
        <a href={`/dashboard/guests/${guestId}/export`} download>
          <Download className="h-4 w-4" aria-hidden />
          Exportar datos (JSON)
        </a>
      </Button>
      {!anonymized && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-red-700 hover:bg-red-50 hover:text-red-800"
          onClick={() => {
            setConfirm("");
            setError("");
            setOpen(true);
          }}
        >
          <Fingerprint className="h-4 w-4" aria-hidden />
          Anonimizar
        </Button>
      )}
      <Modal open={open} title="Derecho al olvido" onClose={() => setOpen(false)}>
        <div className="space-y-3 text-sm text-[var(--text)]">
          <p>
            Se borrarán de forma <strong>irreversible</strong> los datos personales de{" "}
            <strong>{guestName}</strong>: nombre, contacto, fechas, preferencias, alergias, notas internas,
            etiquetas manuales, notas de sus reservas y destinatarios de emails.
          </p>
          <p className="text-[var(--muted)]">
            Se conservan sus reservas y contadores (visitas, no-shows, gasto) de forma anónima para que las
            estadísticas del local no cambien. Te recomendamos exportar antes sus datos si te los ha pedido.
          </p>
          <label htmlFor="anon-confirm" className="block font-medium">
            Escribe <span className="font-mono">ANONIMIZAR</span> para confirmar
          </label>
          <Input
            id="anon-confirm"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
          />
          {error && (
            <p role="alert" className="text-red-600">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending || confirm.trim().toUpperCase() !== "ANONIMIZAR"}
              onClick={anonymize}
            >
              {pending ? "Anonimizando…" : "Anonimizar definitivamente"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
