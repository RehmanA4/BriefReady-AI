import "server-only";

import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { BodyEncodingError, BodyTooLargeError, readBoundedBody } from "@/server/read-body";
import { ExtractionResponseSchema } from "@/domains/extraction";
import { takeDailyQuota } from "@/server/extraction-limit";
import { AiProviderError, type AiProviderConfig, type ProviderExtraction } from "./provider";

type Completion = { content: string } & Omit<NonNullable<ProviderExtraction["upstream"]>, "status">;

const MAX_PROVIDER_RESPONSE_BYTES = 256_000;
const MAX_RETRY_DELAY_MS = 1_000;
const geminiCredentialError = z.object({
  error: z.object({
    details: z.array(z.object({ reason: z.string().optional() })),
  }),
});

function retryAfterSeconds(header: string | null) {
  if (!header) return null;
  const seconds = /^\d+$/.test(header)
    ? Number(header)
    : /^[A-Z][a-z]{2}, /.test(header) ? Math.ceil((Date.parse(header) - Date.now()) / 1_000) : NaN;
  return Number.isFinite(seconds) ? Math.min(86_400, Math.max(0, seconds)) : null;
}

function providerHttpError(response: Response) {
  const { status } = response;
  if (status === 401 || status === 403) return new AiProviderError("invalid_credentials", false, null, status);
  if (status === 429) return new AiProviderError("rate_limited", true, retryAfterSeconds(response.headers.get("retry-after")), status);
  if (status === 400 || status === 404 || status === 422) return new AiProviderError("unsupported_model_capability", false, null, status);
  return new AiProviderError("provider_unavailable", status >= 500, null, status);
}

async function isGeminiCredentialRejection(response: Response, signal: AbortSignal) {
  try {
    const raw = await readBoundedBody(response, 8_192, signal);
    const parsed = geminiCredentialError.safeParse(JSON.parse(raw));
    return parsed.success && parsed.data.error.details.some((detail) => detail.reason === "API_KEY_INVALID");
  } catch {
    signal.throwIfAborted();
    return false;
  }
}

export async function requestExtraction(
  url: string,
  request: Pick<RequestInit, "headers" | "body">,
  config: AiProviderConfig,
  extractContent: (payload: unknown, status: number) => Completion | undefined,
  callerSignal?: AbortSignal,
): Promise<ProviderExtraction> {
  const timeout = AbortSignal.timeout(config.timeoutMs);
  const signal = callerSignal ? AbortSignal.any([callerSignal, timeout]) : timeout;
  const deadline = performance.now() + config.timeoutMs;
  for (let attempt = 0; ; attempt++) {
    let failure: AiProviderError;
    let upstreamStatus: number | undefined;
    try {
      await takeDailyQuota("attempts", signal);
      signal.throwIfAborted();
      const response = await fetch(url, { ...request, method: "POST", redirect: "error", cache: "no-store", signal });
      upstreamStatus = response.status;
      if (!response.ok || response.status === 202) {
        if (config.provider === "gemini" && response.status === 400) {
          if (await isGeminiCredentialRejection(response, signal)) {
            throw new AiProviderError("invalid_credentials", false, null, response.status);
          }
        } else {
          void response.body?.cancel().catch(() => undefined);
        }
        throw providerHttpError(response);
      }
      const raw = await readBoundedBody(response, MAX_PROVIDER_RESPONSE_BYTES, signal);
      const completion = extractContent(JSON.parse(raw), response.status);
      if (!completion) throw new AiProviderError("invalid_structured_output", false, null, upstreamStatus);
      const { content, ...metadata } = completion;
      const result = ExtractionResponseSchema.safeParse(JSON.parse(content));
      if (!result.success) throw new AiProviderError("invalid_structured_output", false, null, upstreamStatus);
      return { output: result.data, upstream: { status: response.status, ...metadata } };
    } catch (error) {
      if (signal.aborted) throw new AiProviderError("request_timeout", !callerSignal?.aborted, null, upstreamStatus);
      if (error instanceof AiProviderError) {
        if (error.code === "protection_unavailable" || error.code === "provider_budget_exhausted") throw error;
        failure = error;
      } else if (error instanceof SyntaxError || error instanceof BodyTooLargeError || error instanceof BodyEncodingError) {
        failure = new AiProviderError("invalid_structured_output", false, null, upstreamStatus,
          error instanceof SyntaxError ? "malformed_json" : undefined);
      } else if (error instanceof TypeError) {
        failure = new AiProviderError("network_failure", true, null, upstreamStatus);
      } else {
        failure = new AiProviderError("provider_unavailable", false, null, upstreamStatus);
      }
    }

    const backoff = Math.max(100 * 2 ** attempt, (failure.retryAfterSeconds ?? 0) * 1_000);
    if (!failure.retryable || attempt >= config.maxRetries || backoff > MAX_RETRY_DELAY_MS || performance.now() + backoff >= deadline) {
      throw failure;
    }
    try {
      await delay(backoff, undefined, { signal });
    } catch {
      throw new AiProviderError("request_timeout", !callerSignal?.aborted);
    }
  }
}
