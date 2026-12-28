import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const key = "briefready-test-private-sentinel";
const source =
  "Build a modern e-commerce website with online payments. The maximum budget is ₹25,000. " +
  "Do not exceed ₹50,000 for licensing. If the client approves SMS, add SMS notifications. " +
  "Delivery ASAP. The website has five pages. It must contain ten separate pages.";

function wrap(content: string, finished = true) {
  return Response.json({ choices: [{ finish_reason: finished ? "stop" : "length", message: { content } }] });
}

const validResult = JSON.stringify({
  candidates: [
    { category: "functional-feature", description: "online payments", quotation: "online payments", explicitness: "explicit", structuredValue: null, ambiguityExplanation: null, suggestedClarification: null },
    { category: "timeline", description: "delivery ASAP", quotation: "ASAP", explicitness: "ambiguous", structuredValue: null, ambiguityExplanation: null, suggestedClarification: null },
  ],
  missingDecisions: [
    { decision: "What is the timeline?", whyRequired: "Timeline not specified", suggestedQuestion: null },
  ],
});

let POST: typeof import("@/app/api/analyze/route").POST;
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("AI_PROVIDER", "openai-compatible");
  vi.stubEnv("AI_MODEL", "test-model");
  vi.stubEnv("AI_API_KEY", key);
  vi.stubEnv("AI_BASE_URL", "https://provider.example/v1/");
  vi.stubEnv("AI_TIMEOUT_MS", "2000");
  vi.stubEnv("AI_MAX_RETRIES", "0");
  vi.stubEnv("AI_MAX_OUTPUT_TOKENS", "1024");
  vi.stubEnv("AI_NVIDIA_JSON_MODE", "schema");
  fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
  ({ POST } = await import("@/app/api/analyze/route"));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/analyze integration", () => {
  it("classifies hybrid extraction results with confirmed and unclear requirements", async () => {
    fetchMock.mockResolvedValueOnce(wrap(validResult));
    const response = await POST(new Request("http://127.0.0.1/api/analyze?mode=hybrid", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText: source }),
    }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const json = await response.json();
    expect(json.requirements).toBeDefined();
    expect(json.missingDecisions).toBeDefined();
    expect(json.metadata).toBeDefined();
    expect(json.metadata.mode).toBe("hybrid");
    expect(json.metadata.totalCandidates).toBeGreaterThan(0);
    expect(json.metadata.confirmedCount + json.metadata.unclearCount).toBe(json.metadata.totalCandidates);
  });

  it("classifies explicit source-supported requirements as confirmed", async () => {
    fetchMock.mockResolvedValueOnce(wrap(validResult));
    const response = await POST(new Request("http://127.0.0.1/api/analyze?mode=hybrid", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText: source }),
    }));
    const json = await response.json();
    const requirements = json.requirements as Array<{ classification: string; description: string }>;
    const confirmed = requirements.filter((r) => r.classification === "confirmed");
    // "online payments" is explicit and source-supported -> confirmed
    expect(confirmed.some((r) => r.description === "online payments")).toBe(true);
  });

  it("keeps ambiguous requirements as unclear", async () => {
    fetchMock.mockResolvedValueOnce(wrap(validResult));
    const response = await POST(new Request("http://127.0.0.1/api/analyze?mode=hybrid", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText: source }),
    }));
    const json = await response.json();
    const requirements = json.requirements as Array<{ classification: string; description: string }>;
    const unclear = requirements.filter((r) => r.classification === "unclear");
    // "ASAP" is ambiguous -> unclear
    expect(unclear.some((r) => r.description === "ASAP")).toBe(true);
  });

  it("keeps missing decisions separate from requirements", async () => {
    fetchMock.mockResolvedValueOnce(wrap(validResult));
    const response = await POST(new Request("http://127.0.0.1/api/analyze?mode=hybrid", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText: source }),
    }));
    const json = await response.json();
    expect(json.missingDecisions.length).toBeGreaterThan(0);
    // Missing decisions should not appear in requirements
    const requirements = json.requirements as Array<{ classification: string }>;
    const missingInRequirements = requirements.filter((r) => r.classification === "missing");
    expect(missingInRequirements.length).toBe(0);
  });

  it("rejects invalid request body", async () => {
    const response = await POST(new Request("http://127.0.0.1/api/analyze", {
      method: "POST", body: "not json", headers: { "Content-Type": "application/json" },
    }));
    expect(response.status).toBe(400);
  });

  it("rejects empty sourceText", async () => {
    const response = await POST(new Request("http://127.0.0.1/api/analyze", {
      method: "POST", body: JSON.stringify({ sourceText: "" }), headers: { "Content-Type": "application/json" },
    }));
    expect(response.status).toBe(400);
  });

  it("works in semantic mode too", async () => {
    fetchMock.mockResolvedValueOnce(wrap(validResult));
    const response = await POST(new Request("http://127.0.0.1/api/analyze?mode=semantic", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText: source }),
    }));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.requirements).toBeDefined();
    expect(json.metadata.mode).toBe("semantic");
    expect(json.requirements.every((item: { provenance: string }) => item.provenance === "semantic-only")).toBe(true);
  });

  it("propagates degraded mode when semantic provider fails", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Provider unavailable"));
    const response = await POST(new Request("http://127.0.0.1/api/analyze?mode=hybrid", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText: source }),
    }));
    // Should return 200 with degraded mode (deterministic-only candidates)
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.metadata.degradedMode).toBe(true);
    expect(json.metadata.mode).toBe("degraded-deterministic-only");
    expect(json.metadata.semanticFailure.code).toBe("provider_unavailable");
    expect(json.missingDecisions).toEqual([]);
  });

  it("preserves independent decisions on the submitted proposal example", async () => {
    const proposal = "Build a modern e-commerce website with five pages. It should have ten separate pages and online payments. Our maximum budget is ₹25,000. Deliver it ASAP. We will provide the logo.";
    fetchMock.mockResolvedValueOnce(wrap(JSON.stringify({
      candidates: [
        { category: "deliverable", quotation: "modern e-commerce website", description: "Modern e-commerce website with Stripe", explicitness: "explicit" },
        { category: "quantity", quotation: "five pages", description: "Five pages", explicitness: "explicit", structuredValue: 5 },
        { category: "quantity", quotation: "ten separate pages", description: "Ten pages", explicitness: "explicit", structuredValue: 10 },
        { category: "functional-feature", quotation: "online payments", description: "Online payments via Stripe", explicitness: "explicit" },
        { category: "timeline", quotation: "ASAP", description: "Delivery tomorrow", explicitness: "explicit", structuredValue: "2027-01-01" },
        { category: "stakeholder-responsibility", quotation: "We will provide the logo", description: "Client provides the logo", explicitness: "explicit" },
      ],
      missingDecisions: [{ decision: "Payment gateway", whyRequired: "Gateway unspecified", quotation: "invented" }],
    })));
    const response = await POST(new Request("http://127.0.0.1/api/analyze", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText: proposal }),
    }));
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const body = await response.json();
    expect(body.requirements).toEqual(expect.arrayContaining([
      expect.objectContaining({ quotation: "e-commerce website", description: "e-commerce website", classification: "confirmed" }),
      expect.objectContaining({ quotation: "modern", classification: "unclear" }),
      expect.objectContaining({ quotation: "online payments", description: "online payments", classification: "confirmed", unverifiedInterpretation: "Online payments via Stripe" }),
      expect.objectContaining({ quotation: "₹25,000", normalizedValue: 25000, operator: "maximum", classification: "confirmed" }),
      expect.objectContaining({ quotation: "We will provide the logo", classification: "confirmed" }),
      expect.objectContaining({ quotation: "ASAP", classification: "unclear", normalizedValue: null }),
    ]));
    for (const quantity of [5, 10]) {
      expect(body.requirements).toContainEqual(expect.objectContaining({
        normalizedValue: quantity, unit: "pages", classification: "unclear", conflictStatus: "open",
        evidenceStrength: "strong", reviewStatus: "pending",
      }));
    }
    for (const { start, end, quotation } of body.requirements) {
      expect(proposal.slice(start, end)).toBe(quotation);
    }
    expect(body.missingDecisions).toEqual([expect.objectContaining({
      classification: "missing", quotation: null, start: null, end: null, reviewStatus: "pending",
    })]);
  });

  it("shares the extraction admission limit with the analysis route", async () => {
    const limit = await import("@/server/extraction-limit");
    const slots = Array.from({ length: 4 }, () => limit.takeExtractionSlot());
    try {
      const response = await POST(new Request("http://127.0.0.1/api/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText: source }),
      }));
      expect(response.status).toBe(429);
      expect(response.headers.get("Retry-After")).toBe("1");
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      for (const slot of slots) if (slot.kind === "allowed") slot.release();
    }
  });
});
