"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { deleteGuestAction } from "@/app/actions/guests";
import { Modal } from "./modal";

export function DeleteGuestButton({
  guestId,
  guestName,
  redirectTo,
}: {
  guestId: string;
  guestName: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function onConfirm() {
    startTransition(async () => {
      const res = await deleteGuestAction(guestId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-red-600 hover:text-red-700"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        Borrar
      </Button>
      <Modal open={open} title="Borrar cliente" onClose={() => setOpen(false)}>
        <p className="text-sm">
          ¿Seguro que quieres borrar a <strong>{guestName}</strong>? Esta acción no se puede
          deshacer.
        </p>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" disabled={pending} onClick={onConfirm}>
            {pending ? "Borrando…" : "Borrar"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
