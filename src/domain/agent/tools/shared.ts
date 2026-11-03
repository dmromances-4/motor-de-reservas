import { z } from "zod";
import { logAgentAction } from "@/domain/agent/audit";
import type { AgentToolContext, ToolExecutionResult } from "@/domain/agent/types";

/**
 * Party size accepted from the LLM. Small local models (e.g. llama3.2:3b via
 * Ollama) often send numbers as strings ("2"), so coerce before validating.
 */
export const partySizeSchema = z.coerce.number().int().min(1).max(50);

export async function auditToolCall(
  ctx: AgentToolContext,
  toolName: string,
  input: unknown,
  result: ToolExecutionResult<unknown>,
) {
  if (!ctx.conversationId) return;

  await logAgentAction({
    conversationId: ctx.conversationId,
    toolName,
    input,
    output: result.output,
    success: result.success,
    error: result.error,
    latencyMs: result.latencyMs,
  });
}

export function channelToReservationSource(
  channel: AgentToolContext["channel"],
): "WIDGET" | "PHONE" | "INSTAGRAM" {
  switch (channel) {
    case "phone":
    case "whatsapp":
      return "PHONE";
    case "instagram":
      return "INSTAGRAM";
    default:
      return "WIDGET";
  }
}
