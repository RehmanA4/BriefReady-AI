import "server-only";
import { z } from "zod";
import { NextResponse } from "next/server";
import { ExtractionRequestSchema, MAX_SOURCE_BYTES } from "@/domains/extraction";
import { AiProviderError, aiErrorMessages, type AiErrorCode } from "./ai/provider";
import { rejectServerCredentials } from "./credential-boundary";
import { takeDailyQuota, takeExtractionSlot } from "./extraction-limit";
import { BodyTooLargeError, readBoundedBody } from "./read-body";

const modes = z.enum(["semantic", "hybrid"]);
type Mode = z.infer<typeof modes>;

const statuses: Record<AiErrorCode, number> = {
  missing_configuration: 503,
  invalid_credentials: 502,
  rate_limited: 429,
  daily_quota_exhausted: 429,
  provider_budget_exhausted: 429,
  protection_unavailable: 503,
  provider_unavailable: 502,
  network_failure: 502,
  request_timeout: 504,
  invalid_structured_output: 502,
  unsupported_model_capability: 502,
};

function json(body: object, status = 200, retryAfter?: number) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfter !== undefined) headers["Retry-After"] = String(retryAfter);
  return NextResponse.json(body, { status, headers });
}

function allowedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return false;
  if (origin === null) return true;
  const target = new URL(request.url);
  // Next may normalize request.url to its internal listener. Use the actual Host,
  // which browser JavaScript cannot override, and ignore forwarding host headers.
  const host = request.headers.get("host") ?? target.host;
  if (!/^(?:[a-z\d.-]+|\[[\da-f:]+\])(?::\d{1,5})?$/i.test(host)) return false;
  const protocol = process.env.VERCEL === "1" ? "https:" : target.protocol;
  const expected = URL.parse(`${protocol}//${host}`);
  return origin === expected?.origin;
}

export async function handleInferenceRequest(
  request: Request,
  defaultMode: Mode,
  run: (source: string, mode: Mode) => Promise<object>,
) {
  if (!allowedOrigin(request)) return json({ error: "Cross-origin analysis is not allowed." }, 403);
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json") return json({ error: "Content-Type must be application/json" }, 415);
  const mode = modes.safeParse(new URL(request.url).searchParams.get("mode") ?? defaultMode);
  if (!mode.success) return json({ error: "mode must be semantic or hybrid" }, 400);

  let release: (() => void) | undefined;
  try {
    const slot = takeExtractionSlot(request);
    if (slot.kind === "limited") throw new AiProviderError("rate_limited", true, slot.retryAfterSeconds);
    release = slot.release;
    const bodySignal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
    let parsed: unknown;
    try {
      parsed = JSON.parse(await readBoundedBody(request, MAX_SOURCE_BYTES, bodySignal));
    } catch (error) {
      if (error instanceof BodyTooLargeError) return json({ error: `Request body exceeds ${MAX_SOURCE_BYTES} byte limit` }, 413);
      if (bodySignal.aborted) return json({ error: "Request body read timed out" }, 408);
      return json({ error: "Invalid JSON request body" }, 400);
    }

    const input = ExtractionRequestSchema.safeParse(parsed);
    if (!input.success) return json({ error: "sourceText is required and must not be empty" }, 400);
    rejectServerCredentials(input.data.sourceText);
    await takeDailyQuota("requests", request.signal);
    const result = await run(input.data.sourceText, mode.data);
    rejectServerCredentials(result);
    return json(result);
  } catch (error) {
    const { code, retryable, retryAfterSeconds, upstreamStatus, outputIssue } =
      error instanceof AiProviderError ? error : new AiProviderError("provider_unavailable");
    const status = statuses[code];
    const retryAfter = retryAfterSeconds ?? (status === 429 ? 1 : undefined);
    return json({
      error: aiErrorMessages[code], code, retryable, retryAfterSeconds: retryAfter, upstreamStatus, outputIssue,
    }, status, retryAfter);
  } finally {
    release?.();
  }
}
