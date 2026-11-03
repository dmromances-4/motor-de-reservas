import Link from "next/link";

export function NoVenue() {
  return (
    <p className="text-zinc-600">
      Sin local asignado.{" "}
      <Link
        href="/dashboard"
        className="font-semibold"
        style={{ color: "var(--teal-deep)" }}
      >
        Crea tu local
      </Link>
    </p>
  );
}
