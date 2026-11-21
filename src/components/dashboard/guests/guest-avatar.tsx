import { cn } from "@/lib/utils";

const PALETTE = [
  ["#e4f7f5", "#1f8f84"],
  ["#ece9ff", "#4a3fd6"],
  ["#fff4d6", "#9a6b00"],
  ["#fde7ef", "#b0245d"],
  ["#e6f0ff", "#2457b0"],
  ["#eaf7e6", "#2f7d1f"],
] as const;

export function initialsOf(firstName: string, lastName?: string | null): string {
  const letter = (s: string | null | undefined) =>
    (s ?? "").split(/\s+/).find((w) => /\p{L}/u.test(w))?.match(/\p{L}/u)?.[0] ?? "";
  const first = letter(firstName);
  // Sin apellido: segunda palabra del nombre (p. ej. en la búsqueda rápida).
  const second = letter(lastName) || letter(firstName.split(/\s+/).slice(1).join(" "));
  return ((first || "?") + second).toUpperCase();
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function GuestAvatar({
  id,
  firstName,
  lastName,
  size = "md",
  vip = false,
}: {
  id: string;
  firstName: string;
  lastName?: string | null;
  size?: "sm" | "md" | "lg";
  vip?: boolean;
}) {
  const [bg, fg] = PALETTE[hash(id) % PALETTE.length];
  return (
    <span
      aria-hidden
      className={cn(
        "font-display relative inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        size === "sm" && "h-8 w-8 text-xs",
        size === "md" && "h-10 w-10 text-sm",
        size === "lg" && "h-16 w-16 text-xl sm:h-20 sm:w-20 sm:text-2xl",
        vip && "ring-2 ring-violet-400 ring-offset-2 ring-offset-[var(--surface)]",
      )}
      style={{ backgroundColor: bg, color: fg }}
    >
      {initialsOf(firstName, lastName)}
    </span>
  );
}
