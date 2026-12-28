import { NextResponse } from "next/server";
import { z } from "zod";

import { ExtractionRequestSchema, MAX_SOURCE_BYTES } from "@/domains/extraction";
import { ExtractionService } from "@/modules/extraction/service";
import { HybridExtractionPipeline } from "@/modules/extraction/hybrid/pipeline";
import { AiProviderError, aiErrorMessages, type AiErrorCode } from "@/server/ai/provider";
import { BodyTooLargeError, readBoundedBody } from "@/server/read-body";

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;
const MAX_CONCURRENT_EXTRACTIONS = 4;
let windowEnds = 0;
let requestsInWindow = 0;
let inFlight = 0;

const statuses: Record<AiErrorCode, number> = {
  missing_configuration: 503,
  invalid_credentials: 502,
  rate_limited: 429,
  provider_unavailable: 502,
  network_failure: 502,
  request_timeout: 504,
  invalid_structured_output: 502,
  unsupported_model_capability: 502,
};

const modeSchema = z.enum(["semantic", "hybrid"]).default("semantic");

function json(body: object, status = 200, retryAfter: number | null = null) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfter !== null) headers["Retry-After"] = String(retryAfter);
  return NextResponse.json(body, { status, headers });
}

function errorResponse(error: AiProviderError) {
  const { code, retryable, retryAfterSeconds, upstreamStatus, outputIssue } = error;
  return json({
    error: aiErrorMessages[code],
    code,
    retryable,
    ...(retryAfterSeconds === null ? {} : { retryAfterSeconds }),
    ...(upstreamStatus === undefined ? {} : { upstreamStatus }),
    ...(outputIssue === undefined ? {} : { outputIssue }),
  }, statuses[code], retryAfterSeconds);
}

export async function POST(request: Request): Promise<NextResponse> {
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json") {
    return json({ error: "Content-Type must be application/json" }, 415);
  }

  const mode = modeSchema.safeParse(new URL(request.url).searchParams.get("mode") ?? undefined);
  if (!mode.success) return json({ error: "mode must be semantic or hybrid" }, 400);

  const bodySignal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readBoundedBody(request, MAX_SOURCE_BYTES, bodySignal));
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return json({ error: `Request body exceeds ${MAX_SOURCE_BYTES} byte limit` }, 413);
    }
    if (bodySignal.aborted) return json({ error: "Request body read timed out" }, 408);
    return json({ error: "Invalid JSON request body" }, 400);
  }

  const input = ExtractionRequestSchema.safeParse(parsed);
  if (!input.success) {
    return json({ error: "sourceText is required and must not be empty" }, 400);
  }

  const now = Date.now();
  if (now >= windowEnds) {
    windowEnds = now + WINDOW_MS;
    requestsInWindow = 0;
  }
  if (requestsInWindow >= MAX_REQUESTS_PER_WINDOW) {
    return errorResponse(new AiProviderError("rate_limited", true, Math.ceil((windowEnds - now) / 1_000)));
  }
  if (inFlight >= MAX_CONCURRENT_EXTRACTIONS) {
    return errorResponse(new AiProviderError("rate_limited", true, 1));
  }

  requestsInWindow += 1;
  inFlight += 1;
  try {
    const sourceText = input.data.sourceText;

    if (mode.data === "hybrid") {
      return json(await new HybridExtractionPipeline().extract(sourceText, request.signal));
    }

    // Semantic-only mode (backward compatible with Phase 1)
    const service = new ExtractionService();
    const result = await service.extract(sourceText, request.signal);
    return json({
      candidates: result.candidates,
      missingDecisions: result.missingDecisions,
      metadata: {
        ...result.metadata,
        mode: "semantic",
      },
    });
  } catch (error) {
    return errorResponse(error instanceof AiProviderError ? error : new AiProviderError("provider_unavailable"));
  } finally {
    inFlight -= 1;
  }
}
