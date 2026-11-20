import { tool } from "ai";
import { z } from "zod";
import { formatInTimeZone } from "date-fns-tz";
import { getAvailabilityBySlug } from "@/domain/reservations/service";
import { auditToolCall, partySizeSchema } from "@/domain/agent/tools/shared";
import type {
  AgentToolContext,
  AvailabilityCheckInput,
  AvailabilityCheckOutput,
  ToolExecutionResult,
} from "@/domain/agent/types";

const availabilityInputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato YYYY-MM-DD"),
  partySize: partySizeSchema,
  serviceId: z.string().optional(),
});

export async function executeAvailabilityCheck(
  ctx: AgentToolContext,
  input: AvailabilityCheckInput,
): Promise<ToolExecutionResult<AvailabilityCheckOutput>> {
  const started = Date.now();

  try {
    const query = {
      slug: ctx.venueSlug,
      date: input.date,
      partySize: input.partySize,
    };
    let result = await getAvailabilityBySlug({
      ...query,
      serviceId: input.serviceId,
    });

    if (!result) {
      return {
        success: false,
        error: "VENUE_NOT_FOUND",
        latencyMs: Date.now() - started,
      };
    }

    // Without a valid serviceId the engine only evaluates the first service
    // (e.g. "Comida"). LLMs rarely know service ids (small models invent
    // them), so check every active service and merge the slots.
    const knownService = result.services.some((s) => s.id === input.serviceId);
    if (!knownService && result.services.length > 1) {
      const perService = await Promise.all(
        result.services.map((s) =>
          getAvailabilityBySlug({ ...query, serviceId: s.id }),
        ),
      );
      result = {
        ...result,
        slots: perService
          .flatMap((r) => r?.slots ?? [])
          .sort(
            (a, b) =>
              new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime(),
          ),
      };
    }

    const serviceNameById = new Map(result.services.map((s) => [s.id, s.name]));

    const availableSlots = result.slots.filter(
      (slot) => slot.availableCapacity >= input.partySize,
    );

    const slots = availableSlots.map((slot) => {
      const start = new Date(slot.dateTime);
      const duration =
        result.services.find((s) => s.id === slot.serviceId)?.durationMinutes ??
        90;
      const end = new Date(start.getTime() + duration * 60_000);
      return {
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        localTime: formatInTimeZone(
          start,
          result.venue.timezone ?? "Europe/Madrid",
          "HH:mm",
        ),
        serviceId: slot.serviceId,
        serviceName: serviceNameById.get(slot.serviceId) ?? "Servicio",
        available: true,
      };
    });

    // Compact human-readable summary (local times grouped by service): small
    // models struggle to read long JSON slot lists.
    const byService = new Map<string, string[]>();
    for (const slot of slots) {
      const times = byService.get(slot.serviceName) ?? [];
      times.push(slot.localTime ?? slot.startTime);
      byService.set(slot.serviceName, times);
    }
    const summary = [...byService]
      .map(([name, times]) => `${name}: ${times.join(", ")}`)
      .join(". ");

    const output: AvailabilityCheckOutput = {
      venueName: result.venue.name,
      date: input.date,
      partySize: input.partySize,
      slots,
      message:
        slots.length > 0
          ? `SÍ hay disponibilidad para ${input.partySize} persona(s) el ${input.date}. Horas libres (hora local): ${summary}.`
          : `No hay huecos para ${input.partySize} persona(s) el ${input.date}.`,
    };

    return {
      success: true,
      output,
      latencyMs: Date.now() - started,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "AVAILABILITY_ERROR",
      latencyMs: Date.now() - started,
    };
  }
}

export function createAvailabilityCheckTool(ctx: AgentToolContext) {
  return tool({
    description:
      "Consulta disponibilidad real del restaurante para una fecha y número de comensales. Obligatorio antes de confirmar cualquier hueco.",
    inputSchema: availabilityInputSchema,
    execute: async (input) => {
      const result = await executeAvailabilityCheck(ctx, input);
      await auditToolCall(ctx, "availability.check", input, result);

      if (!result.success || !result.output) {
        throw new Error(result.error ?? "AVAILABILITY_CHECK_FAILED");
      }

      return result.output;
    },
  });
}

export { availabilityInputSchema };
