import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { HybridExtractionPipeline } from "@/modules/extraction/hybrid/pipeline";

vi.mock("server-only", () => ({}));

const validResult = JSON.stringify({
  candidates: [
    { category: "functional-feature", description: "Clarify search performance", quotation: "Make search fast.", explicitness: "ambiguous", structuredValue: null, ambiguityExplanation: null, suggestedClarification: null },
  ],
  missingDecisions: [],
});

function wrap(content: string, finished = true) {
  return Response.json({ choices: [{ finish_reason: finished ? "stop" : "length", message: { content } }] });
}

describe("Hybrid extraction pipeline", () => {
  const fetchMock = vi.fn<typeof fetch>();
  let originalFetch: typeof fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("AI_PROVIDER", "openai-compatible");
    vi.stubEnv("AI_MODEL", "test-model");
    vi.stubEnv("AI_API_KEY", "test-key-12345");
    vi.stubEnv("AI_BASE_URL", "https://provider.example/v1/");
    vi.stubEnv("AI_TIMEOUT_MS", "5000");
    vi.stubEnv("AI_MAX_RETRIES", "0");
    vi.stubEnv("AI_MAX_OUTPUT_TOKENS", "1024");
    vi.stubEnv("AI_NVIDIA_JSON_MODE", "schema");
  });

  afterEach(() => {
    vi.stubGlobal("fetch", originalFetch);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("returns hybrid mode when both semantic and deterministic succeed", async () => {
    fetchMock.mockResolvedValue(wrap(validResult));
    const pipeline = new HybridExtractionPipeline();
    const result = await pipeline.extract("Build a website with 5 pages.");

    expect(result.metadata.mode).toBe("hybrid");
    expect(result.metadata.semanticCandidateCount).toBeGreaterThanOrEqual(0);
    expect(result.metadata.deterministicCandidateCount).toBeGreaterThanOrEqual(0);
    expect(result.metadata.reconciledCandidateCount).toBe(result.candidates.length);
    expect(result.metadata.totalProcessingDurationMs).toBeGreaterThan(0);
  });

  it("preserves exact source quotations and offsets", async () => {
    fetchMock.mockResolvedValue(wrap(validResult));
    const pipeline = new HybridExtractionPipeline();
    const result = await pipeline.extract("The budget is ₹25,000 maximum.");

    for (const c of result.candidates) {
      if (c.quotation && c.start !== null && c.end !== null) {
        expect("The budget is ₹25,000 maximum.".slice(c.start, c.end)).toBe(c.quotation);
      }
    }
  });

  it("returns degraded-deterministic-only mode when semantic fails", async () => {
    fetchMock.mockRejectedValue(new Error("Provider unavailable"));
    const pipeline = new HybridExtractionPipeline();
    const result = await pipeline.extract("The budget is $5,000.");

    expect(result.metadata.mode).toBe("degraded-deterministic-only");
    expect(result.metadata.degradedMode).toBe(true);
    expect(result.metadata.semanticCandidateCount).toBe(0);
    expect(result.metadata.deterministicCandidateCount).toBeGreaterThan(0);
    expect(result.metadata.warnings.length).toBeGreaterThan(0);
  });

  it("never presents deterministic-only output as hybrid AI analysis", async () => {
    fetchMock.mockRejectedValue(new Error("Provider unavailable"));
    const pipeline = new HybridExtractionPipeline();
    const result = await pipeline.extract("The budget is $5,000.");

    expect(result.metadata.mode).toBe("degraded-deterministic-only");
    expect(result.metadata.degradedMode).toBe(true);
    for (const c of result.candidates) {
      expect(c.provenance).toBe("deterministic-only");
    }
  });

  it("includes processing metadata with all required fields", async () => {
    fetchMock.mockResolvedValue(wrap(validResult));
    const pipeline = new HybridExtractionPipeline();
    const result = await pipeline.extract("Build a website with 5 pages by January 15, 2027.");

    const m = result.metadata;
    expect(m.mode).toBeDefined();
    expect(typeof m.semanticCandidateCount).toBe("number");
    expect(typeof m.deterministicCandidateCount).toBe("number");
    expect(typeof m.reconciledCandidateCount).toBe("number");
    expect(typeof m.duplicateCount).toBe("number");
    expect(typeof m.disagreementCount).toBe("number");
    expect(typeof m.totalProcessingDurationMs).toBe("number");
    expect(typeof m.degradedMode).toBe("boolean");
    expect(Array.isArray(m.warnings)).toBe(true);
  });

  it("handles empty source text", async () => {
    const pipeline = new HybridExtractionPipeline();
    await expect(pipeline.extract("")).rejects.toThrow("Invalid extraction source text");
  });

  it("output has valid candidate structure", async () => {
    fetchMock.mockResolvedValue(wrap(validResult));
    const pipeline = new HybridExtractionPipeline();
    const result = await pipeline.extract("Make search fast.");

    // All candidates should have required fields
    for (const c of result.candidates) {
      expect(c.id).toBeDefined();
      expect(c.category).toBeDefined();
      expect(c.description).toBeDefined();
      expect(["semantic-only", "deterministic-only", "both"]).toContain(c.provenance);
    }
    expect(Array.isArray(result.missingDecisions)).toBe(true);
  });
});
