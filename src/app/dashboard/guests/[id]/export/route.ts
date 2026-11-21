import { getCrmAccess } from "@/lib/crm-access";
import { exportGuestData } from "@/domain/crm/gdpr-service";
import { GuestError } from "@/domain/crm/guest-service";

/** RGPD (derecho de acceso): descarga en JSON de los datos del cliente. Solo MANAGER/OWNER. */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  let access;
  try {
    access = await getCrmAccess();
  } catch {
    return new Response("No autorizado", { status: 401 });
  }
  if (!access.canManage) return new Response("Prohibido", { status: 403 });
  const { id } = await ctx.params;
  try {
    const { fileName, json } = await exportGuestData(access.venueId, id, access.userName);
    return new Response(json, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof GuestError) return new Response(e.message, { status: 404 });
    throw e;
  }
}
