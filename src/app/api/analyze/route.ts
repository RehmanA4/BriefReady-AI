import { NextResponse } from "next/server";
import { z } from "zod";

import { ExtractionRequestSchema, MAX_SOURCE_BYTES } from "@/domains/extraction";
import { AnalysisService } from "@/modules/intelligence/analysis";
import { BodyTooLargeError, readBoundedBody } from "@/server/read-body";
import { takeExtractionSlot } from "@/server/extraction-limit";
import { AiProviderError, aiErrorMessages } from "@/server/ai/provider";

const modeSchema = z.enum(["semantic", "hybrid"]).default("hybrid");

function json(body: object, status = 200, retryAfter: number | null = null) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfter !== null) headers["Retry-After"] = String(retryAfter);
  return NextResponse.json(body, { status, headers });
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

  const slot = takeExtractionSlot();
  if (slot.kind === "limited") {
    return json({ error: "Rate limit exceeded", code: "rate_limited", retryable: true }, 429, slot.retryAfterSeconds);
  }
  try {
    const sourceText = input.data.sourceText;
    const service = new AnalysisService();
    const result = await service.analyzeSource(sourceText, request.signal, mode.data);

    const { sourceMode, ...metadata } = result.metadata;
    return json({
      requirements: result.requirements,
      missingDecisions: result.missingDecisions,
      questionnaire: result.questionnaire,
      metadata: { ...metadata, mode: sourceMode },
    });
  } catch (error) {
    if (error instanceof AiProviderError) {
      const { code, retryable, retryAfterSeconds, upstreamStatus } = error;
      const status = code === "missing_configuration" ? 503
        : code === "rate_limited" ? 429 : code === "request_timeout" ? 504 : 502;
      return json({ error: aiErrorMessages[code], code, retryable, upstreamStatus }, status, retryAfterSeconds);
    }
    return json({ error: "Analysis failed", code: "analysis_failed" }, 502);
  } finally {
    slot.release();
  }
}
