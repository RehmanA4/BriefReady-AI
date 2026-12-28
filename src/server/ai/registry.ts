import "server-only";

import { getAiEnv } from "@/server/env";
import { GeminiProvider } from "./gemini";
import { MockAiProvider } from "./mock";
import { OpenAICompatibleProvider } from "./openai-compatible";
import { AiProviderError, type AiProvider, type AiProviderConfig } from "./provider";

export function selectProvider(): AiProvider {
  const parsed = getAiEnv();
  if (!parsed.success) {
    throw new AiProviderError("missing_configuration");
  }
  const env = parsed.data;
  const provider = env.AI_PROVIDER;
  if (!provider) throw new AiProviderError("missing_configuration");
  if (provider === "mock") return new MockAiProvider();

  const model = provider === "gemini"
    ? env.AI_MODEL?.replace(/^models\//, "")
    : env.AI_MODEL;
  if (!env.AI_API_KEY || !model ||
      (provider === "gemini" && !/^[\w][\w.-]*$/.test(model)) ||
      (provider === "openai-compatible" && !env.AI_BASE_URL)) {
    throw new AiProviderError("missing_configuration");
  }

  const config: AiProviderConfig = {
    provider,
    model,
    apiKey: env.AI_API_KEY,
    baseUrl: env.AI_BASE_URL ?? null,
    timeoutMs: env.AI_TIMEOUT_MS,
    maxRetries: env.AI_MAX_RETRIES,
    maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
    nvidiaJsonMode: env.AI_NVIDIA_JSON_MODE,
  };
  return config.provider === "gemini" ? new GeminiProvider(config) : new OpenAICompatibleProvider(config);
}
