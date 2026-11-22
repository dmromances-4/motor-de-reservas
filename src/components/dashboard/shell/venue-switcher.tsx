"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { setActiveVenue } from "@/app/actions/dashboard";

export type VenueOption = { id: string; name: string; roleLabel: string | null };

function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "··"
  );
}

/**
 * Local activo en la cabecera. Con varios locales es un selector (guarda la
 * cookie `activeVenueId` y refresca); con uno solo, solo muestra el nombre.
 */
export function VenueSwitcher({ active, venues }: { active: VenueOption | null; venues: VenueOption[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const name = active?.name ?? "Sin local";

  const badge = (
    <span
      aria-hidden
      className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-semibold"
      style={{ backgroundColor: "var(--teal-soft)", color: "var(--teal-deep)", border: "1px solid var(--line)" }}
    >
      {initialsOf(name)}
    </span>
  );
  const label = (
    <span className="min-w-0 text-left">
      <span
        className="block text-[0.6rem] font-semibold uppercase tracking-[0.2em]"
        style={{ color: "var(--muted-2)" }}
      >
        Local activo{active?.roleLabel ? ` · ${active.roleLabel}` : ""}
      </span>
      <span className="font-display block truncate text-base font-semibold leading-tight" style={{ color: "var(--ink)" }}>
        {name}
      </span>
    </span>
  );

  if (venues.length < 2) {
    return (
      <div className="flex min-w-0 items-center gap-2.5">
        {badge}
        {label}
      </div>
    );
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className="flex min-w-0 max-w-full items-center gap-2.5 rounded-xl p-1 pr-2 text-left outline-none hover:bg-[var(--bg-2)] focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
        aria-label={`Cambiar de local (actual: ${name})`}
      >
        {badge}
        {label}
        {pending ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--muted)]" aria-hidden />
        ) : (
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden />
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 max-h-[60vh] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border bg-[var(--surface)] p-1.5 shadow-lg"
          style={{ borderColor: "var(--line)" }}
        >
          <DropdownMenu.Label className="px-2 py-1.5 text-xs font-semibold" style={{ color: "var(--muted)" }}>
            Tus locales
          </DropdownMenu.Label>
          {venues.map((v) => (
            <DropdownMenu.Item
              key={v.id}
              disabled={pending}
              onSelect={() => {
                if (v.id === active?.id) return;
                start(async () => {
                  await setActiveVenue(v.id);
                  router.refresh();
                });
              }}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm outline-none data-[highlighted]:bg-[var(--bg-2)]"
            >
              <Check
                className="h-4 w-4 shrink-0"
                style={{ opacity: v.id === active?.id ? 1 : 0, color: "var(--teal-deep)" }}
                aria-hidden
              />
              <span className="min-w-0 flex-1 truncate" style={{ color: "var(--ink)" }}>
                {v.name}
              </span>
              {v.roleLabel && (
                <span className="text-xs" style={{ color: "var(--muted)" }}>
                  {v.roleLabel}
                </span>
              )}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
