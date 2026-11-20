"use server";

import { redirect } from "next/navigation";
import {
  cancelByToken,
  reconfirmByToken,
} from "@/domain/communications/guest-link-service";

/**
 * Acciones públicas del enlace de reserva. La autorización es el propio token
 * firmado (HMAC), que se verifica en el servicio de dominio.
 */

function tokenFrom(formData: FormData): string {
  const token = String(formData.get("token") ?? "");
  if (!token || token.length > 300) throw new Error("INVALID_TOKEN");
  return token;
}

export async function reconfirmReservationAction(formData: FormData) {
  const token = tokenFrom(formData);
  const result = await reconfirmByToken(token);
  redirect(
    `/r/${encodeURIComponent(token)}?resultado=${result.ok ? "reconfirmada" : "error"}`,
  );
}

export async function cancelReservationAction(formData: FormData) {
  const token = tokenFrom(formData);
  const result = await cancelByToken(token);
  redirect(
    `/r/${encodeURIComponent(token)}?resultado=${result.ok ? "cancelada" : "error"}`,
  );
}
