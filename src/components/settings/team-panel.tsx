"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, Loader2, Mail, RotateCw, Trash2, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormAlert } from "@/components/auth/form-alert";
import { GoogleLogo } from "@/components/auth/google-button";
import {
  changeMemberRoleAction,
  inviteMemberAction,
  removeMemberAction,
  revokeInvitationAction,
  type TeamActionState,
} from "@/app/actions/team";
import {
  ROLE_LABELS,
  TEAM_ASSIGNABLE_ROLES,
  TEAM_ROLE_DESCRIPTIONS,
  isTeamRole,
  type TeamRole,
  type VenueRole,
} from "@/domain/venue/permissions";
import { cn } from "@/lib/utils";

export type TeamPanelMember = {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: VenueRole;
  joinedAt: string;
  hasGoogle: boolean;
};

export type TeamPanelInvitation = {
  id: string;
  email: string;
  role: VenueRole;
  createdAt: string;
  expiresAt: string;
  invitedByName: string | null;
};

const dateFmt = (iso: string) =>
  new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });

const selectClass =
  "h-9 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)] disabled:opacity-60";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function InviteForm({ venueId, emailVerified }: { venueId: string; emailVerified: boolean }) {
  const [state, action, pending] = useActionState<TeamActionState, FormData>(inviteMemberAction, null);
  const [role, setRole] = useState<TeamRole>("HOST");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      <input type="hidden" name="venueId" value={venueId} />
      {!emailVerified && (
        <FormAlert tone="error">
          Confirma tu email para invitar al equipo. Usa «Reenviar email» en el aviso de arriba si no encuentras el enlace.
        </FormAlert>
      )}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="invite-email">Email</Label>
          <Input id="invite-email" name="email" type="email" required placeholder="nombre@restaurante.com" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-role">Rol</Label>
          <select
            id="invite-role"
            name="role"
            value={role}
            onChange={(e) => isTeamRole(e.target.value) && setRole(e.target.value)}
            className={cn(selectClass, "h-11 w-full rounded-xl px-3")}
          >
            {TEAM_ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <Button disabled={pending || !emailVerified} className="h-11">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <UserPlus className="h-4 w-4" aria-hidden />}
          Invitar
        </Button>
      </div>
      <p className="text-xs text-[var(--muted)]">{TEAM_ROLE_DESCRIPTIONS[role]} El enlace caduca en 7 días.</p>
      {state && <FormAlert tone={state.ok ? "success" : "error"}>{state.message}</FormAlert>}
    </form>
  );
}

/**
 * Gestión del equipo del local (sección Equipo de ajustes): invitar por
 * email con rol, invitaciones pendientes, cambiar rol y quitar acceso. Solo
 * el propietario (o superadmin) edita; el resto lo ve en solo lectura.
 */
export function TeamPanel({
  venueId,
  venueName,
  canManage,
  currentUserId,
  members,
  invitations,
  emailVerified = true,
}: {
  venueId: string;
  venueName: string;
  canManage: boolean;
  currentUserId: string;
  members: TeamPanelMember[];
  invitations: TeamPanelInvitation[];
  /** Email de quien mira confirmado: sin él no puede invitar ni reenviar invitaciones. */
  emailVerified?: boolean;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<TeamActionState>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const ownerCount = members.filter((m) => m.role === "OWNER").length;

  function run(key: string, fn: () => Promise<TeamActionState>) {
    setBusy(key);
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await fn();
        setFeedback(result);
        router.refresh();
      } catch {
        setFeedback({ ok: false, message: "No se ha podido guardar el cambio. Inténtalo de nuevo." });
      } finally {
        setBusy(null);
        setConfirmRemove(null);
      }
    });
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <section
          aria-labelledby="team-invite-title"
          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6"
        >
          <h3 id="team-invite-title" className="font-display text-base font-semibold text-[var(--ink)]">
            Invitar al equipo
          </h3>
          <p className="mt-1 mb-4 text-sm text-[var(--muted)]">
            Enviaremos un enlace para que cree su acceso (con contraseña o Google) o vincule su cuenta actual a {venueName}.
          </p>
          <InviteForm venueId={venueId} emailVerified={emailVerified} />
        </section>
      )}

      {feedback && <FormAlert tone={feedback.ok ? "success" : "error"}>{feedback.message}</FormAlert>}

      <section
        aria-labelledby="team-members-title"
        className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="team-members-title" className="font-display text-base font-semibold text-[var(--ink)]">
            Miembros <span className="text-sm font-normal text-[var(--muted)]">({members.length})</span>
          </h3>
          {!canManage && (
            <p className="text-xs text-[var(--muted)]">Solo el propietario puede cambiar roles o invitar.</p>
          )}
        </div>
        <ul className="mt-4 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
          {members.map((m) => {
            const isSelf = m.userId === currentUserId;
            const lastOwner = m.role === "OWNER" && ownerCount <= 1;
            const rowBusy = busy?.endsWith(m.membershipId);
            return (
              <li key={m.membershipId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--teal-soft)] text-xs font-semibold text-[var(--teal-deep)]"
                >
                  {initials(m.name) || "·"}
                </span>
                <div className="min-w-[11rem] flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium text-[var(--ink)]">
                    {m.name}
                    {isSelf && <span className="text-xs font-normal text-[var(--muted)]">(tú)</span>}
                    {m.hasGoogle && (
                      <span title="Entra con Google" className="inline-flex">
                        <GoogleLogo className="h-3.5 w-3.5" />
                        <span className="sr-only">Entra con Google</span>
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-[var(--muted)]">
                    {m.email} · desde {dateFmt(m.joinedAt)}
                  </p>
                </div>
                {canManage && m.role !== "SUPER_ADMIN" ? (
                  <div className="flex items-center gap-2">
                    <label className="sr-only" htmlFor={`role-${m.membershipId}`}>
                      Rol de {m.name}
                    </label>
                    <select
                      id={`role-${m.membershipId}`}
                      value={m.role}
                      disabled={Boolean(busy) || lastOwner}
                      title={lastOwner ? "El local necesita al menos un propietario" : undefined}
                      onChange={(e) => {
                        const role = e.target.value;
                        run(`role:${m.membershipId}`, () =>
                          changeMemberRoleAction(venueId, m.membershipId, role),
                        );
                      }}
                      className={selectClass}
                    >
                      {TEAM_ASSIGNABLE_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                    {confirmRemove === m.membershipId ? (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            run(`remove:${m.membershipId}`, () => removeMemberAction(venueId, m.membershipId))
                          }
                        >
                          {rowBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
                          {isSelf ? "Salir del local" : "Quitar acceso"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(null)} aria-label="Cancelar">
                          <X className="h-3.5 w-3.5" aria-hidden />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={Boolean(busy) || lastOwner}
                        title={lastOwner ? "No puedes quitar al único propietario" : `Quitar acceso a ${m.name}`}
                        aria-label={`Quitar acceso a ${m.name}`}
                        onClick={() => setConfirmRemove(m.membershipId)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                    )}
                  </div>
                ) : (
                  <span className="rounded-full bg-[var(--bg-2)] px-2.5 py-0.5 text-xs text-[var(--text)]">
                    {ROLE_LABELS[m.role]}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {canManage && (
        <section
          aria-labelledby="team-pending-title"
          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft sm:p-6"
        >
          <h3 id="team-pending-title" className="font-display text-base font-semibold text-[var(--ink)]">
            Invitaciones pendientes{" "}
            <span className="text-sm font-normal text-[var(--muted)]">({invitations.length})</span>
          </h3>
          {invitations.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--muted)]">No hay invitaciones esperando respuesta.</p>
          ) : (
            <ul className="mt-4 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
              {invitations.map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Mail className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden />
                  <div className="min-w-[11rem] flex-1">
                    <p className="truncate text-sm font-medium text-[var(--ink)]">{inv.email}</p>
                    <p className="flex flex-wrap items-center gap-1 text-xs text-[var(--muted)]">
                      {ROLE_LABELS[inv.role]}
                      <span aria-hidden>·</span>
                      <Clock className="h-3 w-3" aria-hidden /> caduca el {dateFmt(inv.expiresAt)}
                      {inv.invitedByName && (
                        <>
                          <span aria-hidden>·</span> invitó {inv.invitedByName}
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={Boolean(busy) || !emailVerified}
                      title={emailVerified ? undefined : "Confirma tu email para reenviar invitaciones"}
                      onClick={() =>
                        run(`resend:${inv.id}`, async () => {
                          const fd = new FormData();
                          fd.set("venueId", venueId);
                          fd.set("email", inv.email);
                          fd.set("role", inv.role);
                          return inviteMemberAction(null, fd);
                        })
                      }
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden /> Reenviar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={Boolean(busy)}
                      onClick={() => run(`revoke:${inv.id}`, () => revokeInvitationAction(venueId, inv.id))}
                    >
                      Anular
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
