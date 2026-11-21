import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { CrmForbiddenError, getCrmAccess, type CrmAccess } from "@/lib/crm-access";
import { GuestError } from "@/domain/crm/guest-service";
import { TagError } from "@/domain/crm/tag-service";
import { CRM_FORBIDDEN_MESSAGE } from "@/domain/crm/permissions";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

/**
 * Ejecuta una acción del CRM sobre el local activo con control de rol.
 * `manage`: solo MANAGER/OWNER (HOST solo consulta y añade notas).
 */
export async function runCrmAction<T>(
  fn: (access: CrmAccess) => Promise<T>,
  opts: { manage?: boolean; revalidate?: string[] } = {},
): Promise<ActionResult<T>> {
  try {
    const access = await getCrmAccess();
    if (opts.manage && !access.canManage) throw new CrmForbiddenError("FORBIDDEN");
    const data = await fn(access);
    for (const p of opts.revalidate ?? ["/dashboard/guests"]) revalidatePath(p);
    return { ok: true, data };
  } catch (e) {
    if (e instanceof CrmForbiddenError) return { ok: false, error: CRM_FORBIDDEN_MESSAGE };
    if (e instanceof GuestError || e instanceof TagError) return { ok: false, error: e.message };
    if (e instanceof ZodError) return { ok: false, error: e.issues.map((i) => i.message).join(". ") };
    if (e instanceof Error && e.message === "FORBIDDEN") {
      return { ok: false, error: "No tienes acceso a este local" };
    }
    console.error("[crm action]", e);
    return { ok: false, error: "No se pudo completar la operación" };
  }
}
