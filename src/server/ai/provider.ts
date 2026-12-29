import "server-only";

import type { ExtractionResponse } from "@/domains/extraction";

export type AiProviderName = "gemini" | "openai-compatible" | "mock";

export interface AiProviderConfig {
  provider: AiProviderName;
  model: string;
  apiKey: string | null;
  baseUrl: string | null;
  timeoutMs: number;
  maxRetries: number;
  maxOutputTokens: number;
  nvidiaJsonMode?: "schema" | "prompt";
}

export type ProviderExtraction = {
  output: ExtractionResponse;
  upstream?: {
    status: number;
    returnedModel?: string;
    jsonMode?: "json_schema" | "json_object" | "prompt";
    reasoningPresent?: boolean;
  };
};

export interface AiProvider {
  readonly name: AiProviderName;
  readonly model: string;
  extract(sourceText: string, signal?: AbortSignal): Promise<ProviderExtraction>;
}

export const aiErrorMessages = {
  missing_configuration: "AI extraction is unavailable because provider configuration is missing or invalid.",
  invalid_credentials: "The AI provider rejected the configured credentials.",
  rate_limited: "AI extraction is rate limited. Try again later.",
  daily_quota_exhausted: "The daily analysis request limit has been reached. Try again after it resets.",
  provider_budget_exhausted: "The daily AI provider limit has been reached. Try again after it resets.",
  protection_unavailable: "Analysis is temporarily unavailable. Try again later.",
  provider_unavailable: "The AI provider could not complete the request.",
  network_failure: "The AI provider could not be reached.",
  request_timeout: "AI extraction timed out.",
  invalid_structured_output: "The AI provider returned invalid extraction output.",
  unsupported_model_capability: "The configured AI model could not process this extraction request.",
} as const;

export type AiErrorCode = keyof typeof aiErrorMessages;

export class AiProviderError extends Error {
  constructor(
    readonly code: AiErrorCode,
    readonly retryable = false,
    readonly retryAfterSeconds: number | null = null,
    readonly upstreamStatus?: number,
    readonly outputIssue?: "truncated" | "malformed_json",
  ) {
    super(aiErrorMessages[code]);
    this.name = "AiProviderError";
  }
}
