import { describe, expect, it, vi } from "vitest";
import { AnalysisService } from "@/modules/intelligence/analysis";
import type { HybridCandidate, HybridExtractionResult } from "@/modules/extraction/hybrid/reconcile";

vi.mock("server-only", () => ({}));

function candidate(overrides: Partial<HybridCandidate>): HybridCandidate {
  return {
    id: "00000000-0000-0000-0000-000000000000",
    category: "other",
    description: "",
    quotation: null,
    start: null,
    end: null,
    provenance: "semantic-only",
    deterministicIds: [],
    semanticIds: [],
    normalizedValue: null,
    operator: null,
    context: "none",
    rawValue: null,
    unit: null,
    methods: [],
    ruleIds: [],
    contextText: null,
    relationships: [],
    ...overrides,
  };
}

function result(candidates: HybridCandidate[], degraded = false): HybridExtractionResult {
  return {
    candidates,
    missingDecisions: [],
    metadata: {
      mode: degraded ? "degraded-deterministic-only" : "hybrid",
      semanticCandidateCount: candidates.length,
      deterministicCandidateCount: 0,
      reconciledCandidateCount: candidates.length,
      duplicateCount: 0,
      disagreementCount: 0,
      semanticProcessingDurationMs: null,
      deterministicProcessingDurationMs: 0,
      totalProcessingDurationMs: 0,
      degradedMode: degraded,
      warnings: [],
    },
  };
}

const source =
  "Build a modern e-commerce website with online payments. The maximum budget is ₹25,000. " +
  "Do not exceed ₹50,000 for licensing. If the client approves SMS, add SMS notifications. " +
  "Delivery ASAP. The website has five pages. It must contain ten separate pages. " +
  "The client retains logo ownership.";

function at(quotation: string, src: string = source): { start: number; end: number } {
  const start = src.indexOf(quotation);
  return { start, end: start + quotation.length };
}

describe("AnalysisService classification", () => {
  const service = new AnalysisService();
  it.each([
    {
      source: "🚀 Build an inventory dashboard for warehouse staff. It should track stock levels and export reorder reports. The client will provide sample data.",
      candidates: [["deliverable", "Build an inventory dashboard for warehouse staff"], ["functional-feature", "It should track stock levels and export reorder reports"], ["stakeholder-responsibility", "The client will provide sample data"]],
      expected: ["inventory dashboard for warehouse staff", "track stock levels", "export reorder reports", "The client will provide sample data"],
    },
    {
      source: "Create a ticket triage tool for support teams. It must record incoming requests and send email notifications. We will provide documentation.",
      candidates: [["deliverable", "Create a ticket triage tool for support teams"], ["functional-feature", "It must record incoming requests and send email notifications"], ["stakeholder-responsibility", "We will provide documentation"]],
      expected: ["ticket triage tool for support teams", "record incoming requests", "send email notifications", "We will provide documentation"],
    },
  ])("confirms anchored scope across unrelated domains", ({ source, candidates, expected }) => {
    const analysis = service.analyze(result(candidates.map(([category, quotation]) => candidate({
      id: crypto.randomUUID(), category, quotation, ...at(quotation, source), explicitness: "explicit",
    }))), source);
    expect(analysis.requirements.filter(({ classification }) => classification === "confirmed").map(({ quotation }) => quotation)).toEqual(expected);
    expect(new Set(analysis.requirements.map(({ id }) => id)).size).toBe(expected.length);
    for (const { quotation, start, end } of analysis.requirements) {
      expect(source.slice(start!, end!)).toBe(quotation);
    }
  });

  it.each([
    ["Do not send email alerts.", "send email alerts", "negated"],
    ["Don’t send email alerts.", "send email alerts", "negated"],
    ["If the client approves, send email alerts.", "send email alerts", "conditional"],
    ["It should send email alerts only if approved.", "send email alerts", "conditional"],
    ["It should send email alerts after approval.", "send email alerts", "conditional"],
    ["It should send email alerts but only if approved.", "send email alerts", "conditional"],
    ["Should it send email alerts?", "send email alerts", "none"],
    ["It should send email alerts or SMS notifications.", "send email alerts", "none"],
    ["It must send email alerts. It must not send email alerts.", "It must send email alerts", "none"],
    ["Example: It should send email alerts.", "send email alerts", "none"],
  ] as const)("does not confirm unsupported action scope in %s", (source, quotation, context) => {
    const analysis = service.analyze(result([candidate({
      id: crypto.randomUUID(), category: "functional-feature", quotation, ...at(quotation, source), explicitness: "explicit",
    })]), source);
    expect(analysis.requirements).toHaveLength(1);
    expect(analysis.requirements[0]).toMatchObject({ classification: "unclear", context, quotation });
  });

  it("keeps action wording from settling an overlapping quantity conflict", () => {
    const request = "It must display five pages. It must display ten pages.";
    const [fiveId, tenId] = [crypto.randomUUID(), crypto.randomUUID()];
    const quoted = ["display five pages", "display ten pages"];
    const analysis = service.analyze(result([
      ...quoted.map((quotation) => candidate({
        id: crypto.randomUUID(), category: "functional-feature", quotation, ...at(quotation, request), explicitness: "explicit",
      })),
      ...([ [fiveId, tenId, "five pages", 5], [tenId, fiveId, "ten pages", 10] ] as const).map(([id, targetId, quotation, normalizedValue]) => candidate({
        id, category: "numeric-quantity", quotation, ...at(quotation, request), provenance: "deterministic-only",
        normalizedValue, operator: "exact", unit: "pages",
        relationships: [{ targetId, relationship: "value-disagreement", reason: "Conflicting page counts" }],
      })),
    ]), request);
    expect(analysis.metadata.confirmedCount).toBe(0);
    expect(analysis.requirements.filter(({ conflictStatus }) => conflictStatus === "open").map(({ normalizedValue }) => normalizedValue)).toEqual([5, 10]);
  });


  it("classifies explicit source-supported requirements as confirmed", async () => {
    const { start, end } = at("online payments");
    const hybrid: HybridExtractionResult = result([
      candidate({
        category: "functional-feature",
        description: "online payments feature",
        quotation: "online payments",
        start,
        end,
        explicitness: "explicit",
        context: "none",
        provenance: "both",
        relationships: [],
      }),
    ]);
    const classification = service.analyze(hybrid, source);
    const confirmed = classification.requirements.filter((r) => r.classification === "confirmed");
    expect(confirmed.length).toBe(1);
    expect(confirmed[0].evidenceStrength).toBe("strong");
    expect(confirmed[0].quotation).toBe("online payments");
  });

  it("keeps subjective terms unclear without invalidating separate explicit requirements", async () => {
    const modernPos = at("modern e-commerce website");
    const paymentsPos = at("online payments");
    const hybrid: HybridExtractionResult = result([
      candidate({
        category: "deliverable",
        description: "modern e-commerce website",
        quotation: "modern e-commerce website",
        start: modernPos.start,
        end: modernPos.end,
        explicitness: "explicit",
        context: "none",
        provenance: "semantic-only",
        relationships: [],
      }),
      candidate({
        category: "functional-feature",
        description: "online payments",
        quotation: "online payments",
        start: paymentsPos.start,
        end: paymentsPos.end,
        explicitness: "explicit",
        context: "none",
        provenance: "semantic-only",
        relationships: [],
      }),
    ]);
    const classification = service.analyze(hybrid, source);
    const unclear = classification.requirements.filter((r) => r.classification === "unclear");
    const confirmed = classification.requirements.filter((r) => r.classification === "confirmed");
    expect(unclear.some((r) => r.description === "modern e-commerce website")).toBe(true);
    expect(confirmed.some((r) => r.description === "online payments")).toBe(true);
  });

  it("preserves negated requirements as negative constraints, never positive features", async () => {
    const { start, end } = at("Do not exceed ₹50,000");
    const hybrid: HybridExtractionResult = result([
      candidate({
        category: "technical-constraint",
        description: "do not exceed ₹50,000 for licensing",
        quotation: "Do not exceed ₹50,000",
        start,
        end,
        explicitness: "explicit",
        context: "negated",
        provenance: "semantic-only",
        relationships: [],
      }),
    ]);
    const classification = service.analyze(hybrid, source);
    const unclear = classification.requirements.filter((r) => r.classification === "unclear");
    expect(unclear.length).toBe(1);
    expect(unclear[0].context).toBe("negated");
    expect(unclear[0].reason).toContain("Negated");
  });

  it("preserves conditional requirements as conditional, not unconfirmed deliverables", async () => {
    const { start, end } = at("If the client approves SMS, add SMS notifications");
    const hybrid: HybridExtractionResult = result([
      candidate({
        category: "functional-feature",
        description: "add SMS notifications if client approves",
        quotation: "If the client approves SMS, add SMS notifications",
        start,
        end,
        explicitness: "explicit",
        context: "conditional",
        provenance: "semantic-only",
        relationships: [],
      }),
    ]);
    const classification = service.analyze(hybrid, source);
    const unclear = classification.requirements.filter((r) => r.classification === "unclear");
    expect(unclear.length).toBe(1);
    expect(unclear[0].context).toBe("conditional");
    expect(unclear[0].reason).toContain("Conditional");
  });

  it("keeps ASAP deadline as unclear", async () => {
    const { start, end } = at("ASAP");
    const hybrid: HybridExtractionResult = result([
      candidate({
        category: "timeline",
        description: "delivery ASAP",
        quotation: "ASAP",
        start,
        end,
        explicitness: "ambiguous",
        context: "none",
        provenance: "semantic-only",
        relationships: [],
      }),
    ]);
    const classification = service.analyze(hybrid, source);
    const unclear = classification.requirements.filter((r) => r.classification === "unclear");
    expect(unclear.length).toBe(1);
    expect(unclear[0].quotation).toBe("ASAP");
  });

  it("preserves contradictory quantities independently", async () => {
    const pages5Pos = at("five pages");
    const pages10Pos = at("ten separate pages");
    const hybrid: HybridExtractionResult = result([
      candidate({
        category: "numeric-quantity",
        description: "five pages",
        quotation: "five pages",
        start: pages5Pos.start,
        end: pages5Pos.end,
        explicitness: "explicit",
        context: "none",
        provenance: "deterministic-only",
        normalizedValue: 5,
        unit: "pages",
        relationships: [{ targetId: "other-id", relationship: "value-disagreement", reason: "Different comparable values" }],
      }),
      candidate({
        category: "numeric-quantity",
        description: "ten separate pages",
        quotation: "ten separate pages",
        start: pages10Pos.start,
        end: pages10Pos.end,
        explicitness: "explicit",
        context: "none",
        provenance: "deterministic-only",
        normalizedValue: 10,
        unit: "pages",
        relationships: [{ targetId: "first-id", relationship: "value-disagreement", reason: "Different comparable values" }],
      }),
    ]);
    const classification = service.analyze(hybrid, source);
    const unclear = classification.requirements.filter((r) => r.classification === "unclear");
    expect(unclear.length).toBe(2);
    expect(unclear.some((r) => r.normalizedValue === 5)).toBe(true);
    expect(unclear.some((r) => r.normalizedValue === 10)).toBe(true);
    const confirmed = classification.requirements.filter((r) => r.classification === "confirmed");
    expect(confirmed.length).toBe(0);
  });

  it("rejects unsupported quotations - classifies as unclear", async () => {
    const hybrid: HybridExtractionResult = result([
      candidate({
        category: "functional-feature",
        description: "unsupported feature",
        quotation: "fabricated text not in source",
        start: 0,
        end: 5,
        explicitness: "explicit",
        context: "none",
        provenance: "semantic-only",
        relationships: [],
      }),
    ]);
    const classification = service.analyze(hybrid, source);
    const unclear = classification.requirements.filter((r) => r.classification === "unclear");
    expect(unclear.length).toBe(1);
    expect(unclear[0].quotation).toBeNull();
    expect(unclear[0]).toMatchObject({ start: null, end: null, evidenceStrength: "weak" });
    expect(unclear[0].unverifiedInterpretation).toBe("unsupported feature");
  });

  it("quarantines model-only assumptions even when they cite a verbatim but unrelated quote", () => {
    const src = "🚀 The project starts tomorrow.";
    const quotation = "The project starts tomorrow";
    const analysis = service.analyze(result([candidate({
      category: "functional-feature", description: "Implement biometric login",
      quotation, ...at(quotation, src), explicitness: "explicit", structuredValue: "fingerprint",
    })]), src);
    expect(analysis.requirements[0]).toMatchObject({
      classification: "unclear", quotation, start: 3,
      description: quotation, normalizedValue: null, unverifiedInterpretation: "Implement biometric login",
    });
  });

  it("keeps an accurate short quotation in its negative source context", () => {
    const src = "Do not include online payments.";
    const analysis = service.analyze(result([candidate({
      category: "functional-feature", description: "Include online payments",
      quotation: "online payments", ...at("online payments", src), explicitness: "explicit",
    })]), src);
    expect(analysis.requirements[0]).toMatchObject({ classification: "unclear", context: "negated" });
  });

  it("does not anchor model quotations with repeated occurrences", () => {
    const src = "Include online payments. Review online payments.";
    const analysis = service.analyze(result([candidate({
      category: "functional-feature", description: "Enable payments",
      quotation: "online payments", ...at("online payments", src), explicitness: "explicit",
    })]), src);
    expect(analysis.requirements[0]).toMatchObject({ classification: "unclear", quotation: null, start: null, end: null });
  });

  it("keeps a proposed budget question unsettled", () => {
    const src = "Is the maximum budget ₹25,000?";
    const analysis = service.analyze(result([candidate({
      category: "budget", description: "Maximum budget set",
      quotation: src, ...at(src, src), explicitness: "explicit", normalizedValue: 25000,
    })]), src);
    expect(analysis.requirements[0]).toMatchObject({ classification: "unclear", quotation: src });
  });

  it("keeps missing decisions separate from requirements", async () => {
    const hybrid: HybridExtractionResult = {
      ...result([]),
      missingDecisions: [
        { decision: "What is the budget?", whyRequired: "Budget not specified", suggestedQuestion: "What budget?", source: "semantic" },
      ],
    };
    const classification = service.analyze(hybrid, source);
    expect(classification.requirements).toHaveLength(0);
    expect(classification.missingDecisions).toHaveLength(1);
    expect(classification.missingDecisions[0].decision).toBe("What is the budget?");
    expect(classification.metadata.missingCount).toBe(1);
  });

  it("propagates degraded mode", async () => {
    const hybrid: HybridExtractionResult = result([], true);
    const classification = service.analyze(hybrid, source);
    expect(classification.metadata.degradedMode).toBe(true);
    expect(classification.metadata.sourceMode).toBe("degraded-deterministic-only");
  });

  it("classifies maximum budget as confirmed", async () => {
    const { start, end } = at("₹25,000");
    const hybrid: HybridExtractionResult = result([
      candidate({
        category: "budget",
        description: "maximum budget ₹25,000",
        quotation: "₹25,000",
        start,
        end,
        explicitness: "explicit",
        context: "none",
        provenance: "both",
        normalizedValue: 25000,
        operator: "maximum",
        unit: "INR",
        relationships: [],
      }),
    ]);
    const classification = service.analyze(hybrid, source);
    const confirmed = classification.requirements.filter((r) => r.classification === "confirmed");
    expect(confirmed.length).toBe(1);
    expect(confirmed[0].evidenceStrength).toBe("strong");
    expect(confirmed[0].normalizedValue).toBe(25000);
  });
});

describe("AnalysisService result validation", () => {
  const service = new AnalysisService();

  it("validates output against Zod schema", async () => {
    const checkSource = "test feature text";
    const { start, end } = at("test feature", checkSource);
    const hybrid: HybridExtractionResult = result([
      candidate({
        category: "functional-feature",
        description: "test feature",
        quotation: "test feature",
        start,
        end,
        explicitness: "explicit",
        context: "none",
        provenance: "semantic-only",
        relationships: [],
      }),
    ]);
    const classification = service.analyze(hybrid, checkSource);
    expect(classification.requirements.length).toBeGreaterThan(0);
    expect(classification.metadata.processedAt).toBeDefined();
    expect(Array.isArray(classification.metadata.warnings)).toBe(true);
  });
});
