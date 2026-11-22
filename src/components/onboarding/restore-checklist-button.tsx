"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dismissChecklistAction } from "@/app/actions/onboarding";

/** Vuelve a mostrar la checklist "Primeros pasos" en el panel. */
export function RestoreChecklistButton({ venueId }: { venueId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await dismissChecklistAction(venueId, false);
            if (!r.ok) setError(r.error);
            else router.push("/dashboard");
          })
        }
      >
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
        Volver a mostrar Primeros pasos
      </Button>
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
