"use client";

import Link from "next/link";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { CircleHelp, ExternalLink, LogOut, ShieldCheck, UserRound } from "lucide-react";

const itemCls =
  "flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-[var(--ink)] outline-none data-[highlighted]:bg-[var(--bg-2)]";

/** Menú de usuario: Mi cuenta, widget público, ayuda, super admin y salir. */
export function UserMenu({
  name,
  email,
  widgetHref,
  helpHref,
  isSuperAdmin,
  signOutAction,
}: {
  name: string | null;
  email: string;
  widgetHref: string | null;
  /** Centro de ayuda en el idioma del panel. */
  helpHref: string;
  isSuperAdmin: boolean;
  signOutAction: () => Promise<void>;
}) {
  const display = name?.trim() || email;
  const initial = display[0]?.toUpperCase() ?? "?";
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`Menú de usuario: ${display}`}
        className="flex h-9 items-center gap-2 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] pl-1 pr-1 outline-none hover:border-[var(--teal)] focus-visible:ring-2 focus-visible:ring-[var(--teal)] md:pr-3"
      >
        <span
          aria-hidden
          className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold"
          style={{ backgroundColor: "var(--indigo-soft)", color: "var(--indigo-deep)" }}
        >
          {initial}
        </span>
        <span className="hidden max-w-[10rem] truncate text-sm font-medium text-[var(--ink)] md:inline">{display}</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 w-[min(16rem,calc(100vw-1.5rem))] rounded-xl border bg-[var(--surface)] p-1.5 shadow-lg"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="px-2 py-2">
            <p className="truncate text-sm font-semibold text-[var(--ink)]">{display}</p>
            {name && <p className="truncate text-xs text-[var(--muted)]">{email}</p>}
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-[var(--line)]" />
          <DropdownMenu.Item asChild className={itemCls}>
            <Link href="/dashboard/account">
              <UserRound className="h-4 w-4" aria-hidden /> Mi cuenta
            </Link>
          </DropdownMenu.Item>
          {widgetHref && (
            <DropdownMenu.Item asChild className={itemCls}>
              <Link href={widgetHref} target="_blank" rel="noopener">
                <ExternalLink className="h-4 w-4" aria-hidden /> Ver widget de reservas
              </Link>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item asChild className={itemCls}>
            <Link href={helpHref} target="_blank" rel="noopener">
              <CircleHelp className="h-4 w-4" aria-hidden /> Ayuda
            </Link>
          </DropdownMenu.Item>
          {isSuperAdmin && (
            <DropdownMenu.Item asChild className={itemCls}>
              <Link href="/dashboard/admin">
                <ShieldCheck className="h-4 w-4" aria-hidden /> Super admin
              </Link>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Separator className="my-1 h-px bg-[var(--line)]" />
          <form action={signOutAction}>
            <DropdownMenu.Item asChild className={itemCls} onSelect={(e) => e.preventDefault()}>
              <button type="submit" className="w-full">
                <LogOut className="h-4 w-4" aria-hidden /> Salir
              </button>
            </DropdownMenu.Item>
          </form>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
