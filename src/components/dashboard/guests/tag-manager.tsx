"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createTagAction, deleteTagAction, updateTagAction } from "@/app/actions/guests";
import { Modal, TagChip } from "./modal";

type TagWithCount = { id: string; name: string; color: string; guestCount: number };

function TagRow({ tag, onError }: { tag: TagWithCount; onError: (msg: string) => void }) {
  const router = useRouter();
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = name !== tag.name || color !== tag.color;

  function save() {
    startTransition(async () => {
      const res = await updateTagAction(tag.id, { name, color });
      if (!res.ok) onError(res.error);
      else router.refresh();
    });
  }

  function remove() {
    startTransition(async () => {
      const res = await deleteTagAction(tag.id);
      if (!res.ok) onError(res.error);
      else router.refresh();
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <input
        type="color"
        value={color}
        onChange={(e) => setColor(e.target.value)}
        aria-label={`Color de ${tag.name}`}
        className="h-9 w-9 cursor-pointer rounded border border-[var(--line-strong)]"
      />
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label="Nombre de la etiqueta"
        className="h-9 max-w-[14rem]"
      />
      <span className="text-xs text-[var(--muted)]">{tag.guestCount} clientes</span>
      <div className="ml-auto flex gap-1">
        {dirty && (
          <Button type="button" size="sm" disabled={pending} onClick={save}>
            Guardar
          </Button>
        )}
        {confirmDelete ? (
          <>
            <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={remove}>
              Confirmar borrado
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
              No
            </Button>
          </>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-red-600"
            onClick={() => setConfirmDelete(true)}
          >
            Borrar
          </Button>
        )}
      </div>
    </li>
  );
}

export function TagManager({ tags }: { tags: TagWithCount[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#3b82f6");
  const [pending, startTransition] = useTransition();

  function create(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    startTransition(async () => {
      const res = await createTagAction(newName, newColor);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setError("");
      setNewName("");
      router.refresh();
    });
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        Gestionar etiquetas
      </Button>
      <Modal open={open} title="Etiquetas de clientes" onClose={() => setOpen(false)}>
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        <form onSubmit={create} className="flex items-center gap-2">
          <input
            type="color"
            value={newColor}
            onChange={(e) => setNewColor(e.target.value)}
            aria-label="Color de la nueva etiqueta"
            className="h-10 w-10 cursor-pointer rounded border border-[var(--line-strong)]"
          />
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nueva etiqueta (p. ej. VIP)"
            maxLength={40}
          />
          <Button type="submit" disabled={pending || !newName.trim()}>
            Crear
          </Button>
        </form>
        {newName.trim() && (
          <div className="mt-2">
            <TagChip tag={{ name: newName.trim(), color: newColor }} />
          </div>
        )}
        <ul className="mt-4 max-h-[50vh] divide-y divide-[var(--line)] overflow-y-auto">
          {tags.length === 0 && (
            <li className="py-3 text-sm text-[var(--muted)]">Aún no hay etiquetas.</li>
          )}
          {tags.map((t) => (
            <TagRow key={`${t.id}-${t.name}-${t.color}`} tag={t} onError={setError} />
          ))}
        </ul>
        <p className="mt-3 text-xs text-[var(--muted)]">
          Al renombrar una etiqueta se actualizan los segmentos que la usan. Borrarla la quita de
          todos los clientes.
        </p>
      </Modal>
    </>
  );
}
