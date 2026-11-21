"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Sube una imagen a /api/uploads y devuelve su URL. */
async function uploadImage(venueId: string, file: File): Promise<string> {
  const body = new FormData();
  body.set("venueId", venueId);
  body.set("file", file);
  const res = await fetch("/api/uploads", { method: "POST", body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error ?? "No se pudo subir la imagen.");
  return data.url as string;
}

export function ImageUploadButton({
  venueId,
  onUploaded,
  label = "Subir imagen",
  disabled,
  multiple,
}: {
  venueId: string;
  onUploaded: (urls: string[]) => void;
  label?: string;
  disabled?: boolean;
  multiple?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError("");
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) urls.push(await uploadImage(venueId, file));
      onUploaded(urls);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir la imagen.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-1">
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => onFiles(e.target.files)}
      />
      <Button type="button" size="sm" variant="outline" disabled={disabled || busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <ImagePlus className="h-3.5 w-3.5" aria-hidden />}
        {busy ? "Subiendo…" : label}
      </Button>
      <p className="text-xs text-[var(--muted)]">PNG, JPG, WEBP o GIF, máx. 2 MB.</p>
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function ImageThumb({ src, alt, onRemove, disabled }: { src: string; alt: string; onRemove?: () => void; disabled?: boolean }) {
  return (
    <div className="group relative h-24 w-32 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg-2)]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="h-full w-full object-cover" />
      {onRemove && !disabled && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Quitar ${alt}`}
          className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-[var(--ink)] shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
