"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarPlus, Footprints, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NewReservationDialog } from "@/components/dashboard/guests/new-reservation-dialog";

/** Accesos rápidos del Resumen: nueva reserva, walk-in y abrir la sala. */
export function QuickActions({ timezone }: { timezone: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => setOpen(true)}>
        <CalendarPlus className="h-4 w-4" aria-hidden /> Nueva reserva
      </Button>
      <Button asChild variant="outline">
        <Link href="/dashboard/floor-plan?walkin=1">
          <Footprints className="h-4 w-4" aria-hidden /> Walk-in
        </Link>
      </Button>
      <Button asChild variant="outline">
        <Link href="/dashboard/host">
          <LayoutGrid className="h-4 w-4" aria-hidden /> Abrir sala
        </Link>
      </Button>
      <NewReservationDialog open={open} onClose={() => setOpen(false)} prefill={{}} timezone={timezone} />
    </div>
  );
}
