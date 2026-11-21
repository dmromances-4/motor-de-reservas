"use client";

import { useId, useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PASSWORD_MAX_LENGTH,
  passwordRequirements,
  passwordStrength,
} from "@/domain/auth/password-policy";
import { cn } from "@/lib/utils";

const STRENGTH_COLORS = ["", "bg-red-500", "bg-amber-500", "bg-emerald-500", "bg-emerald-600"];

/**
 * Campo de contraseña con botón de mostrar/ocultar y, si `withMeter`, medidor
 * de fuerza y lista de requisitos (los mismos que valida el servidor).
 */
export function PasswordField({
  name,
  label,
  autoComplete = "current-password",
  withMeter = false,
  value,
  onChange,
  required = true,
}: {
  name: string;
  label: string;
  autoComplete?: "current-password" | "new-password";
  withMeter?: boolean;
  value?: string;
  onChange?: (value: string) => void;
  required?: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [internal, setInternal] = useState("");
  const current = value ?? internal;
  const strength = passwordStrength(current);
  const requirements = passwordRequirements(current);
  const describedBy = withMeter ? `${id}-req` : undefined;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          maxLength={PASSWORD_MAX_LENGTH}
          required={required}
          value={current}
          onChange={(e) => {
            setInternal(e.target.value);
            onChange?.(e.target.value);
          }}
          aria-describedby={describedBy}
          className="pr-11"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-[var(--muted)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--teal)]"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
        </button>
      </div>
      {withMeter && (
        <div id={`${id}-req`} className="space-y-2 pt-1">
          <div className="flex items-center gap-3">
            <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden>
              {[1, 2, 3, 4].map((step) => (
                <span
                  key={step}
                  className={cn(
                    "h-1.5 rounded-full transition-colors",
                    strength.score >= step ? STRENGTH_COLORS[strength.score] : "bg-[var(--line)]",
                  )}
                />
              ))}
            </div>
            <span className="shrink-0 whitespace-nowrap text-right text-xs font-medium text-[var(--muted)]" aria-live="polite">
              {strength.label ? `Fuerza: ${strength.label.toLowerCase()}` : ""}
            </span>
          </div>
          <ul className="grid gap-1 text-xs sm:grid-cols-2">
            {requirements.map((r) => (
              <li
                key={r.id}
                className={cn("flex items-center gap-1.5", r.met ? "text-emerald-700" : "text-[var(--muted)]")}
              >
                {r.met ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden /> : <X className="h-3.5 w-3.5 shrink-0" aria-hidden />}
                <span>
                  {r.label}
                  <span className="sr-only">{r.met ? " (cumplido)" : " (pendiente)"}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
