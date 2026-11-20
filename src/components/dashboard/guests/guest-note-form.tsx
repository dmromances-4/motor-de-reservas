"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addGuestNote } from "@/app/actions/crm";

export function GuestNoteForm({ venueId, guestId }: { venueId: string; guestId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body = note.trim();
    if (!body) return;
    startTransition(async () => {
      await addGuestNote(venueId, guestId, body);
      setNote("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <Input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Nueva nota interna..."
        maxLength={2000}
      />
      <Button type="submit" variant="outline" disabled={pending || !note.trim()}>
        Añadir nota
      </Button>
    </form>
  );
}
