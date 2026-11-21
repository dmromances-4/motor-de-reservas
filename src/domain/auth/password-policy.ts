/**
 * Política de contraseñas compartida entre servidor y navegador (sin Node APIs).
 *
 * Requisitos mínimos (bloqueantes): 8–128 caracteres, al menos una letra y un
 * número, y que no sea una contraseña obvia. El medidor de fuerza es
 * orientativo: puntúa longitud y variedad de caracteres.
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordRequirement = {
  id: "length" | "letter" | "number" | "not-common";
  label: string;
  met: boolean;
};

const COMMON_PASSWORDS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "password123",
  "contraseña",
  "contrasena",
  "contraseña1",
  "qwerty123",
  "qwertyuiop",
  "abc12345",
  "abcd1234",
  "11111111",
  "00000000",
  "iloveyou1",
  "admin123",
  "welcome1",
  "bienvenido1",
  "restaurante1",
  "reservas123",
]);

export function passwordRequirements(password: string): PasswordRequirement[] {
  return [
    {
      id: "length",
      label: `Entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres`,
      met:
        password.length >= PASSWORD_MIN_LENGTH &&
        password.length <= PASSWORD_MAX_LENGTH,
    },
    { id: "letter", label: "Al menos una letra", met: /\p{L}/u.test(password) },
    { id: "number", label: "Al menos un número", met: /\d/.test(password) },
    {
      id: "not-common",
      label: "Que no sea una contraseña habitual",
      met: password.length > 0 && !COMMON_PASSWORDS.has(password.toLowerCase()),
    },
  ];
}

export function isPasswordAcceptable(password: string): boolean {
  return passwordRequirements(password).every((r) => r.met);
}

/** Mensaje de error para el primer requisito incumplido, o null si es válida. */
export function passwordPolicyError(password: string): string | null {
  const failed = passwordRequirements(password).find((r) => !r.met);
  if (!failed) return null;
  switch (failed.id) {
    case "length":
      return `La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`;
    case "letter":
      return "La contraseña debe incluir al menos una letra.";
    case "number":
      return "La contraseña debe incluir al menos un número.";
    case "not-common":
      return "Esa contraseña es demasiado habitual. Elige otra.";
  }
}

export type PasswordStrength = {
  /** 0 (vacía) – 4 (muy fuerte) */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
};

const STRENGTH_LABELS = ["", "Débil", "Aceptable", "Buena", "Muy buena"] as const;

export function passwordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: "" };
  if (!isPasswordAcceptable(password)) return { score: 1, label: STRENGTH_LABELS[1] };

  let points = 0;
  if (password.length >= 10) points++;
  if (password.length >= 14) points++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++;
  if (/[^\p{L}\d]/u.test(password)) points++;
  // Penaliza repeticiones largas ("aaaa1111").
  if (/(.)\1{3,}/.test(password)) points = Math.max(0, points - 1);

  const score = (points >= 3 ? 4 : points === 2 ? 3 : 2) as 2 | 3 | 4;
  return { score, label: STRENGTH_LABELS[score] };
}
