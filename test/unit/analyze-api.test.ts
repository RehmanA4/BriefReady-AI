import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnalysisResponseSchema } from "@/domains/classification";
import { generateBrief } from "@/modules/generation/brief";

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
  it("confirms the Azure dashboard and its capabilities separately from implementation questions", async () => {
    const sourceText = "Build a cloud security monitoring dashboard for our Azure infrastructure. It should detect suspicious login attempts and send email alerts. Make it user-friendly and highly secure. Our maximum budget is ₹40,000. Complete it as soon as possible. We will provide Azure access.";
    const quotedCandidates = [
      ["deliverable", "Build a cloud security monitoring dashboard for our Azure infrastructure", "Build and host the dashboard in Azure"],
      ["functional-feature", "It should detect suspicious login attempts", "Detect anomalous events with an unspecified threshold"],
      ["functional-feature", "and send email alerts", "Send email alerts with a provider still to be chosen"],
      ["other", "Make it user-friendly", "Make the dashboard easy to use"],
      ["other", "and highly secure", "Keep the dashboard highly secure"],
      ["budget", "Our maximum budget is ₹40,000", "Maximum budget ₹40,000"],
      ["timeline", "Complete it as soon as possible", "Complete ASAP"],
      ["stakeholder-responsibility", "We will provide Azure access", "The client provides Azure access"],
    ];
    const missing = ["Email delivery mechanism for alerts", "Definition of suspicious login attempts", "Dashboard hosting environment"];
    fetchMock.mockResolvedValueOnce(wrap(JSON.stringify({
      candidates: quotedCandidates.map(([category, quotation, description]) => ({
        category, quotation, description, explicitness: category === "functional-feature" ? "ambiguous" : "explicit",
      })),
      missingDecisions: missing.map((decision) => ({ decision, whyRequired: "Implementation choice is open.", suggestedQuestion: "Use the model suggestion verbatim?" })),
    })));
    const response = await POST(new Request("http://127.0.0.1/api/analyze", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText }),
    }));
    expect(response.status).toBe(200);
    const result = AnalysisResponseSchema.parse(await response.json());
    const confirmed = result.requirements.filter(({ classification }) => classification === "confirmed");
    expect(confirmed.map(({ description }) => description)).toEqual([
      "cloud security monitoring dashboard for our Azure infrastructure", "detect suspicious login attempts",
      "send email alerts", "Maximum budget ₹40,000", "We will provide Azure access",
    ]);
    expect(result.requirements.filter(({ classification }) => classification === "unclear").map(({ quotation }) => quotation))
      .toEqual(expect.arrayContaining(["user-friendly", "secure", "Complete it as soon as possible"]));
    expect(result.metadata).toMatchObject({ confirmedCount: 5, unclearCount: 6, missingCount: 3, totalCandidates: 11 });
    expect(result.missingDecisions.map(({ decision }) => decision)).toEqual(missing);
    const brief = generateBrief(result, sourceText);
    expect(brief.deliverables.map(({ text }) => text)).toEqual([
      "cloud security monitoring dashboard for our Azure infrastructure", "detect suspicious login attempts", "send email alerts",
    ]);
    expect(brief.sections).toEqual(expect.arrayContaining([
      expect.objectContaining({ heading: "Budget", items: [{ text: "Maximum budget ₹40,000", quotation: "₹40,000" }] }),
      expect.objectContaining({ heading: "Client Responsibilities", items: [{ text: "We will provide Azure access", quotation: "We will provide Azure access" }] }),
      expect.objectContaining({ heading: "To be Confirmed", items: expect.arrayContaining(missing.map((text) => ({ text }))) }),
    ]));
    expect(result.questionnaire.questions.map(({ question }) => question)).toEqual(expect.arrayContaining([
      "Which service should deliver the alerts?",
      "What criteria should the system use to identify suspicious or unusual events?",
      "Where should this application be hosted?",
      "What delivery date should replace “as soon as possible”?",
      "What measurable target or example should define “user-friendly”?",
      "What measurable target or example should define “secure”?",
    ]));
    expect(result.questionnaire.questions).toHaveLength(7);
    const ids = new Set([...result.requirements, ...result.missingDecisions].map(({ id }) => id));
    for (const question of result.questionnaire.questions) {
      expect(question.relatedIds.every((id) => ids.has(id))).toBe(true);
    }
    for (const { quotation, start, end } of [...result.requirements, ...result.questionnaire.questions, ...result.missingDecisions]) {
      if (quotation === null) expect([start, end]).toEqual([null, null]);
      else expect(sourceText.slice(start!, end!)).toBe(quotation);
    }
    expect(result.questionnaire.plainText).not.toContain("Use the model suggestion verbatim?");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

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

  it.each(["request_timeout", "invalid_structured_output"])("labels %s as deterministic degradation", async (code) => {
    vi.stubEnv("AI_TIMEOUT_MS", "100");
    const cancel = vi.fn();
    fetchMock.mockResolvedValueOnce(code === "request_timeout"
      ? new Response(new ReadableStream({ cancel }))
      : wrap("{malformed"));
    const response = await POST(new Request("http://127.0.0.1/api/analyze?mode=hybrid", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceText: "🚀 Build a website with five pages. Deliver ASAP." }),
    }));
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.metadata).toMatchObject({
      mode: "degraded-deterministic-only", degradedMode: true, semanticFailure: { code },
    });
    expect(result.requirements.length).toBeGreaterThan(0);
    expect(result.requirements.every((row: { provenance: string }) => row.provenance === "deterministic-only")).toBe(true);
    expect(result.questionnaire.metadata.degradedMode).toBe(true);
    expect(result.questionnaire.plainText).toContain("Limited analysis");
    expect(fetchMock).toHaveBeenCalledOnce();
    if (code === "request_timeout") expect(cancel).toHaveBeenCalledOnce();
  });

  it("rejects a multibyte body over the byte limit before invoking the provider", async () => {
    const response = await POST(new Request("http://127.0.0.1/api/analyze", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceText: "🚀".repeat(12_500) }),
    }));
    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps an asserted spending cap separate from a rejected amount and deduplicates missing decisions", async () => {
    const sourceText = "🚀 Our budget is not ₹50,000. We can spend a maximum of ₹20,000. The client will provide all images.";
    const decision = { decision: "Delivery date", whyRequired: "To schedule work.", suggestedQuestion: null };
    fetchMock.mockResolvedValueOnce(wrap(JSON.stringify({
      candidates: [{
        category: "stakeholder-responsibility", description: "The client will provide all images",
        quotation: "The client will provide all images", explicitness: "explicit",
        structuredValue: null, ambiguityExplanation: null, suggestedClarification: null,
      }],
      missingDecisions: [decision, { ...decision, decision: "DELIVERY  DATE" },
        { ...decision, decision: "What will be the final budget for the portfolio website?" }],
    })));
    const response = await POST(new Request("http://127.0.0.1/api/analyze?mode=hybrid", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText }),
    }));
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.requirements).toEqual(expect.arrayContaining([
      expect.objectContaining({ quotation: "₹50,000", classification: "unclear", context: "negated" }),
      expect.objectContaining({ quotation: "₹20,000", classification: "confirmed", operator: "maximum" }),
      expect.objectContaining({ quotation: "The client will provide all images", classification: "confirmed" }),
    ]));
    expect(result.missingDecisions).toHaveLength(1);
    expect(result.metadata.missingCount).toBe(1);
    for (const { quotation, start, end } of result.requirements) {
      expect(sourceText.slice(start, end)).toBe(quotation);
    }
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

  it("preserves independent deliverables and merges duplicate SMS questions from overlapping provider evidence", async () => {
    const sourceText = "Build a modern e-commerce website with five pages. It should have ten separate pages. Add SMS notifications only if the budget permits. Make the interface simple.";
    const candidates = [
      { category: "quantity", description: "Five pages", quotation: "Build a modern e-commerce website with five pages", structuredValue: 5 },
      { category: "quantity", description: "Ten pages", quotation: "It should have ten separate pages", structuredValue: 10 },
      { category: "functional-feature", description: "SMS", quotation: "Add SMS notifications only if the budget permits", structuredValue: null },
      { category: "deliverable", description: "Entire scope", quotation: sourceText, structuredValue: null },
    ].map((candidate) => ({ ...candidate, explicitness: "explicit" }));
    fetchMock.mockResolvedValueOnce(wrap(JSON.stringify({ candidates, missingDecisions: [] })));
    const response = await POST(new Request("http://127.0.0.1/api/analyze?mode=hybrid", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText }),
    }));
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.requirements).toEqual(expect.arrayContaining([
      expect.objectContaining({ quotation: "e-commerce website", classification: "confirmed", conflictStatus: null }),
      expect.objectContaining({ quotation: "modern", classification: "unclear", conflictStatus: null }),
      expect.objectContaining({ normalizedValue: 5, conflictStatus: "open" }),
      expect.objectContaining({ normalizedValue: 10, conflictStatus: "open" }),
    ]));
    expect(result.questionnaire.questions.filter(({ question }: { question: string }) => question.includes("allocated to SMS"))).toHaveLength(1);
    const { generateBrief } = await import("@/modules/generation/brief");
    const brief = generateBrief(result, sourceText);
    expect(brief.deliverables.map(({ text }) => text)).toEqual(["e-commerce website"]);
    expect(brief.sections.find(({ heading }) => heading === "Conditional Requirements")?.items.map(({ text }) => text))
      .toEqual(["Add SMS notifications only if the budget permits"]);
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
    const questionnaire = body.questionnaire;
    expect(questionnaire.questions[0]).toMatchObject({ priority: "blocker", source: "conflict-hint" });
    expect(questionnaire.questions[0].question).toContain("5 or 10");
    expect(questionnaire.metadata.blockerCount).toBe(1);
    const gateway = questionnaire.questions.find((q: { question: string }) => q.question.includes("payment gateway"));
    expect(gateway).toMatchObject({ priority: "high", quotation: "online payments" });
    expect(gateway.relatedIds).toContain(body.missingDecisions[0].id);
    expect(questionnaire.questions.filter((q: { category: string }) => q.category === "deadline")).toHaveLength(1);
    expect(questionnaire.questions.some((q: { category: string }) => q.category === "budget")).toBe(false);
    expect(questionnaire.plainText).not.toMatch(/Stripe|supply the logo/);
    for (const { quotation, start, end, relatedIds } of questionnaire.questions) {
      if (quotation !== null) expect(proposal.slice(start, end)).toBe(quotation);
      for (const id of relatedIds) {
        expect([...body.requirements, ...body.missingDecisions].some((item) => item.id === id)).toBe(true);
      }
    }
  });

  it("emits no clarification for a fully specified request even with stale model suggestions", async () => {
    const sourceText = "Build an e-commerce website with five pages: Home, Products, Checkout, About, and Contact. Include online payments via Stripe. Deliver by January 15, 2027. Maximum project budget: ₹25,000. The client will provide the logo, product images and descriptions. Acceptance criteria: all five pages load and the Stripe sandbox successfully completes one checkout.";
    const missingDecisions = ["Payment gateway", "Delivery deadline", "Project budget", "Logo supplier", "Product images and content", "Acceptance criteria", "Page structure"]
      .map((decision) => ({ decision, whyRequired: "Candidate from the model", suggestedQuestion: "Please supply this answer." }));
    fetchMock.mockResolvedValueOnce(wrap(JSON.stringify({ candidates: [], missingDecisions })));
    const response = await POST(new Request("http://127.0.0.1/api/analyze", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceText }),
    }));
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const body = await response.json();
    expect(body.questionnaire).toMatchObject({ questions: [], plainText: "No clarification questions.", metadata: { totalQuestions: 0, degradedMode: false } });
  });

  it("shares the extraction admission limit with the analysis route", async () => {
    const limit = await import("@/server/extraction-limit");
    const slots = Array.from({ length: 4 }, () => limit.takeExtractionSlot(new Request("http://127.0.0.1")));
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
