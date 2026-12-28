import { expect, it, vi } from "vitest";
import { ExtractionService } from "@/modules/extraction/service";
import { AiProviderError } from "./provider";

vi.mock("server-only", () => ({}));

const configuredProvider = process.env.AI_PROVIDER?.trim();
const configured = configuredProvider === "gemini" || configuredProvider === "openai-compatible";
const hasCredentials = Boolean(process.env.AI_API_KEY?.trim());
const ready = configured && hasCredentials;
if (!ready) process.stdout.write("Live AI smoke skipped: select a live provider and configure AI_API_KEY.\n");

it.skipIf(!ready)("performs real semantic extraction with the configured live provider", async () => {
  const source = "Build a customer portal. Do not add SMS alerts. Make search fast. If the client approves SSO, add SSO.";
  const start = performance.now();
  const result = await new ExtractionService().extract(source).catch((error: unknown) => {
    const details = error instanceof AiProviderError
      ? { code: error.code, upstreamStatus: error.upstreamStatus, outputIssue: error.outputIssue }
      : { code: "unexpected_error" };
    throw new Error(JSON.stringify({ ...details, latencyMs: Math.round(performance.now() - start) }));
  });
  expect(result.metadata.provider).toBe(configuredProvider);
  expect(result.metadata.upstream?.status).toBe(200);
  expect(result.candidates.length).toBeGreaterThan(0);
  const quotations = result.candidates.flatMap(({ quotation }) => quotation === null ? [] : [quotation]);
  expect(quotations.length).toBeGreaterThan(0);
  expect(quotations.every((quotation) => source.includes(quotation))).toBe(true);
  process.stdout.write(JSON.stringify({
    requestedModel: result.metadata.model,
    ...result.metadata.upstream,
    latencyMs: Math.round(performance.now() - start),
    candidateCount: result.candidates.length,
    exactQuotations: quotations.length,
    missingDecisionCount: result.missingDecisions.length,
  }) + "\n");
}, 65_000);
