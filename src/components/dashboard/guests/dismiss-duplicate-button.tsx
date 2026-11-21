"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { dismissDuplicateAction } from "@/app/actions/guest-crm";

export function DismissDuplicateButton({ a, b, redirectTo }: { a: string; b: string; redirectTo?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await dismissDuplicateAction(a, b);
          if (!res.ok) return window.alert(res.error);
          if (redirectTo) router.push(redirectTo);
          else router.refresh();
        })
      }
    >
      {pending ? "Guardando…" : "No es la misma persona"}
    </Button>
  );
}
