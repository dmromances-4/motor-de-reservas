import { describe, expect, it } from "vitest";
import { resolveAgentModel } from "./model";

type ModelLike = { provider: string; modelId: string };

describe("resolveAgentModel", () => {
  it("returns none without configuration", () => {
    expect(resolveAgentModel({})).toEqual({
      model: null,
      provider: "none",
      modelId: null,
    });
  });

  it("uses Ollama chat completions when AI_PROVIDER=ollama", () => {
    const r = resolveAgentModel({
      AI_PROVIDER: "ollama",
      OLLAMA_BASE_URL: "http://host.docker.internal:11434/v1",
      AI_MODEL: "llama3.2:3b",
      GOOGLE_GENERATIVE_AI_API_KEY: "ignored",
    });
    expect(r.provider).toBe("ollama");
    expect(r.modelId).toBe("llama3.2:3b");
    const m = r.model as unknown as ModelLike;
    expect(m.modelId).toBe("llama3.2:3b");
    expect(m.provider).toBe("ollama.chat");
  });

  it("defaults the Ollama model", () => {
    const r = resolveAgentModel({ AI_PROVIDER: "ollama" });
    expect(r.modelId).toBe("llama3.2:3b");
  });

  it("keeps Google first, then OpenAI, when no provider is forced", () => {
    expect(
      resolveAgentModel({
        GOOGLE_GENERATIVE_AI_API_KEY: "g",
        OPENAI_API_KEY: "o",
      }).provider,
    ).toBe("google");
    expect(
      resolveAgentModel({ OPENAI_API_KEY: "o" }).provider,
    ).toBe("openai");
  });
});
