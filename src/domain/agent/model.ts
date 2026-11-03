import { google } from "@ai-sdk/google";
import { createOpenAI, openai } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

export type AgentModelProvider = "google" | "openai" | "ollama" | "none";

const DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434/v1";
const DEFAULT_OLLAMA_MODEL = "llama3.2:3b";

/**
 * Resolves the LLM used by the booking agent.
 *
 * - `AI_PROVIDER=ollama` (or `openai-compatible`): any OpenAI-compatible
 *   Chat Completions endpoint, e.g. a local Ollama. Configure with
 *   `OLLAMA_BASE_URL` (default http://localhost:11434/v1), `AI_MODEL`
 *   (default llama3.2:3b) and optionally `OLLAMA_API_KEY`.
 * - Otherwise (or `AI_PROVIDER=google|openai`): Gemini if
 *   GOOGLE_GENERATIVE_AI_API_KEY is set, else OpenAI if OPENAI_API_KEY is set.
 */
export function resolveAgentModel(
  env: Record<string, string | undefined> = process.env,
): {
  model: LanguageModel | null;
  provider: AgentModelProvider;
  modelId: string | null;
} {
  const forced = env.AI_PROVIDER?.trim().toLowerCase();

  if (forced === "ollama" || forced === "openai-compatible") {
    const modelId = env.AI_MODEL || DEFAULT_OLLAMA_MODEL;
    const provider = createOpenAI({
      baseURL: env.OLLAMA_BASE_URL || DEFAULT_OLLAMA_BASE_URL,
      apiKey: env.OLLAMA_API_KEY || "ollama",
      name: "ollama",
    });
    // Ollama implements Chat Completions (/v1/chat/completions), not the
    // Responses API that `provider(modelId)` defaults to.
    return { model: provider.chat(modelId), provider: "ollama", modelId };
  }

  if (forced !== "openai" && env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const modelId = env.AGENT_MODEL_GOOGLE ?? "gemini-2.5-flash";
    return { model: google(modelId), provider: "google", modelId };
  }

  if (forced !== "google" && env.OPENAI_API_KEY) {
    const modelId = env.AGENT_MODEL_OPENAI ?? "gpt-4o-mini";
    return { model: openai(modelId), provider: "openai", modelId };
  }

  return { model: null, provider: "none", modelId: null };
}
