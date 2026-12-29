import { describe, expect, it } from "vitest";
import { matchesSourceQuotation } from "@/domains/offsets";
import type { ClassifiedRequirement, ClassificationResult } from "@/domains/classification";
import { generateBrief, formatBriefAsText } from "@/modules/generation/brief";

describe("Source quotation verification (UTF-16 offsets)", () => {
  const source = "The client requested a modern e-commerce website with online payments.";

  it("matches exact quotation at valid UTF-16 offsets", () => {
    const quotation = "modern e-commerce website";
    const start = source.indexOf(quotation);
    const end = start + quotation.length;
    expect(matchesSourceQuotation(source, { start, end }, quotation)).toBe(true);
  });

  it("rejects quotation that does not match source at offsets", () => {
    const quotation = "modern e-commerce website";
    const start = source.indexOf("The client");
    const end = start + quotation.length;
    expect(matchesSourceQuotation(source, { start, end }, quotation)).toBe(false);
  });

  it("handles emoji and multi-byte UTF-16 characters", () => {
    const source = "🚀 Build a modern website with 😀 emoji.";
    const quotation = "🚀 Build a modern website with";
    const start = source.indexOf(quotation);
    const end = start + quotation.length;
    expect(matchesSourceQuotation(source, { start, end }, quotation)).toBe(true);
  });

  it("rejects empty quotation", () => {
    expect(matchesSourceQuotation(source, { start: 0, end: 0 }, "")).toBe(false);
  });

  it("rejects out-of-bounds offsets", () => {
    expect(matchesSourceQuotation(source, { start: -1, end: 5 }, "The")).toBe(false);
    expect(matchesSourceQuotation(source, { start: 0, end: 9999 }, "The")).toBe(false);
  });

  it("rejects start greater than end", () => {
    expect(matchesSourceQuotation(source, { start: 10, end: 5 }, "The client")).toBe(false);
  });
});

describe("Requirement filtering logic", () => {
  const requirements: ClassifiedRequirement[] = [
    {
      id: "req-1",
      category: "deliverable",
      description: "Build a website",
      quotation: "Build a website",
      start: 0,
      end: 15,
      classification: "confirmed",
      evidenceStrength: "strong",
      context: "none",
      reason: "Explicit source statement",
      provenance: "both",
      relatedIds: [],
      normalizedValue: null,
      operator: null,
      rawValue: null,
      unit: null,
      unverifiedInterpretation: null,
      conflictStatus: null,
      reviewStatus: "pending",
    },
    {
      id: "req-2",
      category: "functional-feature",
      description: "Online payments",
      quotation: "online payments",
      start: 50,
      end: 65,
      classification: "unclear",
      evidenceStrength: "moderate",
      context: "none",
      reason: "Ambiguous wording",
      provenance: "semantic-only",
      relatedIds: [],
      normalizedValue: null,
      operator: null,
      rawValue: null,
      unit: null,
      unverifiedInterpretation: null,
      conflictStatus: null,
      reviewStatus: "pending",
    },
    {
      id: "req-3",
      category: "budget",
      description: "Maximum budget ₹25,000",
      quotation: "₹25,000",
      start: 66,
      end: 73,
      classification: "confirmed",
      evidenceStrength: "strong",
      context: "none",
      reason: "Explicit budget cap",
      provenance: "both",
      relatedIds: [],
      normalizedValue: 25000,
      operator: "maximum",
      rawValue: "₹25,000",
      unit: "INR",
      unverifiedInterpretation: null,
      conflictStatus: null,
      reviewStatus: "pending",
    },
    {
      id: "req-4",
      category: "timeline",
      description: "Delivery ASAP",
      quotation: "ASAP",
      start: 100,
      end: 103,
      classification: "unclear",
      evidenceStrength: "weak",
      context: "none",
      reason: "Vague timeline",
      provenance: "semantic-only",
      relatedIds: [],
      normalizedValue: null,
      operator: null,
      rawValue: null,
      unit: null,
      unverifiedInterpretation: null,
      conflictStatus: null,
      reviewStatus: "pending",
    },
  ];

  it("filters confirmed requirements only", () => {
    const confirmed = requirements.filter((r) => String(r.classification) === "confirmed");
    expect(confirmed).toHaveLength(2);
    expect(confirmed.map((r) => r.id)).toContain("req-1");
    expect(confirmed.map((r) => r.id)).toContain("req-3");
  });

  it("filters unclear requirements only", () => {
    const unclear = requirements.filter((r) => String(r.classification) === "unclear");
    expect(unclear).toHaveLength(2);
    expect(unclear.map((r) => r.id)).toContain("req-2");
    expect(unclear.map((r) => r.id)).toContain("req-4");
  });

  it("filters missing requirements only", () => {
    const missing = requirements.filter((r) => String(r.classification) === "missing");
    expect(missing).toHaveLength(0);
  });

  it("counts classifications correctly", () => {
    const counts = {
      all: requirements.length,
      confirmed: requirements.filter((r) => String(r.classification) === "confirmed").length,
      unclear: requirements.filter((r) => String(r.classification) === "unclear").length,
      missing: requirements.filter((r) => String(r.classification) === "missing").length,
    };
    expect(counts.all).toBe(4);
    expect(counts.confirmed).toBe(2);
    expect(counts.unclear).toBe(2);
    expect(counts.missing).toBe(0);
  });
});

describe("Missing decisions handling", () => {
  it("handles empty missing decisions array", () => {
    const missingDecisions: ClassificationResult["missingDecisions"] = [];
    expect(missingDecisions).toHaveLength(0);
  });

  it("handles missing decision without quotation", () => {
    const decision = {
      decision: "What is the timeline?",
      whyRequired: "No deadline specified",
      suggestedQuestion: "When is delivery needed?",
      source: "semantic",
      classification: "missing",
      quotation: null,
      start: null,
      end: null,
      evidenceStrength: "weak",
      conflictStatus: null,
      reviewStatus: "pending",
    };
    expect(decision.quotation).toBeNull();
    expect(decision.start).toBeNull();
    expect(decision.end).toBeNull();
  });
});

describe("BriefGenerator", () => {
  const confirmedDeliverable: ClassifiedRequirement = {
    id: "req-1",
    category: "deliverable",
    description: "e-commerce website",
    quotation: "e-commerce website",
    start: 0,
    end: 32,
    classification: "confirmed",
    evidenceStrength: "strong",
    context: "none",
    reason: "Explicit source statement",
    provenance: "both",
    relatedIds: [],
    normalizedValue: null,
    operator: null,
    rawValue: null,
    unit: null,
    unverifiedInterpretation: null,
    conflictStatus: null,
    reviewStatus: "pending",
  };

  const confirmedBudget: ClassifiedRequirement = {
    id: "req-2",
    category: "budget",
    description: "Maximum budget ₹25,000",
    quotation: "₹25,000",
    start: 55,
    end: 63,
    classification: "confirmed",
    evidenceStrength: "strong",
    context: "none",
    reason: "Explicit budget cap",
    provenance: "both",
    relatedIds: [],
    normalizedValue: 25000,
    operator: "maximum",
    rawValue: "₹25,000",
    unit: "INR",
    unverifiedInterpretation: null,
    conflictStatus: null,
    reviewStatus: "pending",
  };

  const unclearTimeline: ClassifiedRequirement = {
    id: "req-3",
    category: "timeline",
    description: "Delivery ASAP",
    quotation: "ASAP",
    start: 100,
    end: 103,
    classification: "unclear",
    evidenceStrength: "weak",
    context: "none",
    reason: "Vague timeline",
    provenance: "semantic-only",
    relatedIds: [],
    normalizedValue: null,
    operator: null,
    rawValue: null,
    unit: null,
    unverifiedInterpretation: null,
    conflictStatus: null,
    reviewStatus: "pending",
  };

  const missingBudgetDecision: ClassificationResult["missingDecisions"][number] = {
    decision: "What is the total budget?",
    whyRequired: "No budget specified",
    suggestedQuestion: "What is the total project budget?",
    source: "semantic",
    classification: "missing",
    quotation: null,
    start: null,
    end: null,
    evidenceStrength: "weak",
    conflictStatus: null,
    reviewStatus: "pending",
  };

  const conflictingPages1: ClassifiedRequirement = {
    id: "req-5",
    category: "numeric-quantity",
    description: "five pages",
    quotation: "five pages",
    start: 0,
    end: 10,
    classification: "unclear",
    evidenceStrength: "strong",
    context: "none",
    reason: "Page count specified",
    provenance: "deterministic-only",
    relatedIds: ["req-6"],
    normalizedValue: 5,
    operator: "exact",
    rawValue: "five",
    unit: "pages",
    unverifiedInterpretation: null,
    conflictStatus: "open",
    reviewStatus: "pending",
  };

  const conflictingPages2: ClassifiedRequirement = {
    id: "req-6",
    category: "numeric-quantity",
    description: "ten separate pages",
    quotation: "ten separate pages",
    start: 20,
    end: 35,
    classification: "unclear",
    evidenceStrength: "strong",
    context: "none",
    reason: "Page count specified",
    provenance: "deterministic-only",
    relatedIds: ["req-5"],
    normalizedValue: 10,
    operator: "exact",
    rawValue: "ten",
    unit: "pages",
    unverifiedInterpretation: null,
    conflictStatus: "open",
    reviewStatus: "pending",
  };

  const conditionalSms: ClassifiedRequirement = {
    id: "req-7",
    category: "functional-feature",
    description: "Add SMS notifications",
    quotation: "If the client approves SMS, add SMS notifications",
    start: 0,
    end: 49,
    classification: "unclear",
    evidenceStrength: "moderate",
    context: "conditional",
    reason: "Conditional statement",
    provenance: "semantic-only",
    relatedIds: [],
    normalizedValue: null,
    operator: null,
    rawValue: null,
    unit: null,
    unverifiedInterpretation: null,
    conflictStatus: null,
    reviewStatus: "pending",
  };

  const negatedPayments: ClassifiedRequirement = {
    id: "req-8",
    category: "technical-constraint",
    description: "No online payments",
    quotation: "No online payments",
    start: 0,
    end: 15,
    classification: "unclear",
    evidenceStrength: "strong",
    context: "negated",
    reason: "Negated requirement",
    provenance: "semantic-only",
    relatedIds: [],
    normalizedValue: null,
    operator: null,
    rawValue: null,
    unit: null,
    unverifiedInterpretation: null,
    conflictStatus: null,
    reviewStatus: "pending",
  };

  const clientLogo: ClassifiedRequirement = {
    id: "req-9",
    category: "stakeholder-responsibility",
    description: "Client retains logo ownership",
    quotation: "The client retains logo ownership",
    start: 0,
    end: 36,
    classification: "confirmed",
    evidenceStrength: "strong",
    context: "none",
    reason: "Client responsibility",
    provenance: "both",
    relatedIds: [],
    normalizedValue: null,
    operator: null,
    rawValue: null,
    unit: null,
    unverifiedInterpretation: null,
    conflictStatus: null,
    reviewStatus: "pending",
  };

  const makeResult = (
    requirements: ClassifiedRequirement[],
    missingDecisions: ClassificationResult["missingDecisions"] = [],
  ): ClassificationResult => ({
    requirements,
    missingDecisions,
    questionnaire: {
      questions: [],
      plainText: "",
      metadata: {
        totalQuestions: 0,
        blockerCount: 0,
        highCount: 0,
        mediumCount: 0,
        lowCount: 0,
        degradedMode: false,
      },
    },
    metadata: {
      sourceMode: "hybrid",
      totalCandidates: requirements.length,
      confirmedCount: requirements.filter((r) => String(r.classification) === "confirmed").length,
      unclearCount: requirements.filter((r) => String(r.classification) === "unclear").length,
      missingCount: missingDecisions.length,
      processedAt: new Date().toISOString(),
      degradedMode: false,
      warnings: [],
    },
  });

  function generateWithSource(
    result: ClassificationResult,
    source = result.requirements.flatMap(({ quotation }) => quotation ?? []).join(". "),
  ) {
    const requirements = result.requirements.map((requirement) => {
      if (requirement.quotation === null) return requirement;
      const start = source.indexOf(requirement.quotation);
      expect(start).toBeGreaterThanOrEqual(0);
      return { ...requirement, start, end: start + requirement.quotation.length };
    });
    return generateBrief({ ...result, requirements }, source);
  }

  it("generates confirmed requirements as settled", () => {
    const result = makeResult([confirmedDeliverable]);
    const brief = generateWithSource(result);
    const projectOverview = brief.sections.find((s) => s.heading === "Confirmed Developer Deliverables");
    expect(projectOverview).toBeDefined();
    expect(projectOverview!.items.some((i) => i.text === "e-commerce website")).toBe(true);
  });

  it("keeps unclear requirements out of confirmed sections", () => {
    const result = makeResult([unclearTimeline]);
    const brief = generateWithSource(result);
    const confirmed = brief.sections.filter((s) => s.heading !== "To be Confirmed").flatMap((s) => s.items);
    expect(confirmed.some((i) => i.text === "Delivery ASAP")).toBe(false);
    const toBeConfirmed = brief.sections.find((s) => s.heading === "To be Confirmed");
    expect(toBeConfirmed).toBeDefined();
    expect(toBeConfirmed!.items.some((i) => i.text === "Delivery ASAP")).toBe(true);
  });

  it("keeps missing decisions separate from confirmed requirements", () => {
    const result = makeResult([], [missingBudgetDecision]);
    const brief = generateWithSource(result);
    const toBeConfirmed = brief.sections.find((s) => s.heading === "To be Confirmed");
    expect(toBeConfirmed).toBeDefined();
    expect(toBeConfirmed!.items.some((i) => i.text === "What is the total budget?")).toBe(true);
    const confirmedSections = brief.sections.filter((s) => s.heading !== "To be Confirmed");
    const allConfirmedItems = confirmedSections.flatMap((s) => s.items);
    expect(allConfirmedItems.some((i) => i.text === "What is the total budget?")).toBe(false);
  });

  it("keeps five vs ten pages as unresolved, not settled", () => {
    const result = makeResult([conflictingPages1, conflictingPages2]);
    const brief = generateWithSource(result);
    const confirmed = brief.sections.filter((s) => s.heading !== "To be Confirmed").flatMap((s) => s.items);
    expect(confirmed.some((i) => i.text === "five pages")).toBe(false);
    expect(confirmed.some((i) => i.text === "ten separate pages")).toBe(false);
    const toBeConfirmed = brief.sections.find((s) => s.heading === "To be Confirmed");
    expect(toBeConfirmed).toBeDefined();
    expect(toBeConfirmed!.items.some((i) => i.text === "five pages")).toBe(true);
    expect(toBeConfirmed!.items.some((i) => i.text === "ten separate pages")).toBe(true);
  });

  it("includes budget as confirmed requirement", () => {
    const result = makeResult([confirmedBudget]);
    const brief = generateWithSource(result, "Maximum budget is ₹25,000");
    const budgetSection = brief.sections.find((s) => s.heading === "Budget");
    expect(budgetSection).toBeDefined();
    expect(budgetSection!.items.some((i) => i.text === "Maximum budget ₹25,000")).toBe(true);
  });

  it("keeps client logo as stakeholder responsibility, not deliverable", () => {
    const result = makeResult([clientLogo]);
    const brief = generateWithSource(result, "The client retains logo ownership");
    const clientResp = brief.sections.find((s) => s.heading === "Client Responsibilities");
    expect(clientResp).toBeDefined();
    expect(clientResp!.items.some((i) => i.text === "Client retains logo ownership")).toBe(true);
    const deliverables = brief.deliverables;
    expect(deliverables.some((d) => d.text === "Client retains logo ownership")).toBe(false);
  });

  it("keeps negative requirements negative", () => {
    const result = makeResult([negatedPayments]);
    const brief = generateWithSource(result, "No online payments");
    const exclusions = brief.sections.find((s) => s.heading === "Exclusions and Negative Constraints");
    expect(exclusions).toBeDefined();
    expect(exclusions!.items.some((i) => i.text === "No online payments")).toBe(true);
    expect(brief.deliverables).toEqual([]);
    expect(brief.sections.filter((section) => section.heading !== "Exclusions and Negative Constraints"))
      .toEqual([]);
  });

  it("keeps conditional requirements conditional", () => {
    const result = makeResult([conditionalSms]);
    const brief = generateWithSource(result, "If the client approves SMS, add SMS notifications");
    const conditional = brief.sections.find((s) => s.heading === "Conditional Requirements");
    expect(conditional).toBeDefined();
    expect(conditional!.items.some((i) => i.text === "If the client approves SMS, add SMS notifications")).toBe(true);
  });

  it("does not include conflicting values as settled", () => {
    const result = makeResult([conflictingPages1, conflictingPages2]);
    const brief = generateWithSource(result);
    const confirmed = brief.sections.filter((s) => s.heading !== "To be Confirmed").flatMap((s) => s.items);
    expect(confirmed.some((i) => i.text === "five pages")).toBe(false);
    expect(confirmed.some((i) => i.text === "ten separate pages")).toBe(false);
  });

  it.each([null, "resolved", "dismissed"] as const)("keeps linked deliverables with conflict status %s", (conflictStatus) => {
    const result = makeResult([{ ...confirmedDeliverable, conflictStatus, relatedIds: [confirmedBudget.id] }]);
    expect(generateWithSource(result).deliverables.map(({ text }) => text)).toEqual([confirmedDeliverable.description]);
  });

  it("does not promote a confirmed candidate whose offsets point into a stale source", () => {
    const result = makeResult([{ ...confirmedDeliverable, start: 0, end: confirmedDeliverable.quotation!.length }]);
    const brief = generateBrief(result, "A new source mentions the e-commerce website.");
    expect(brief.deliverables).toEqual([]);
    expect(brief.sections).toEqual([{
      heading: "To be Confirmed", items: [{ text: "A candidate needs verified source evidence." }],
    }]);
  });

  it("keeps a conditional item out of confirmed scope even when its classification says confirmed", () => {
    const brief = generateWithSource(makeResult([{ ...conditionalSms, classification: "confirmed" }]));
    expect(brief.deliverables).toEqual([]);
    expect(brief.sections).toEqual([{
      heading: "Conditional Requirements",
      items: [{ text: conditionalSms.quotation, quotation: conditionalSms.quotation }],
    }]);
  });

  it("retains a condition outside the short evidence quote", () => {
    const source = "Add SMS notifications only if the client approves.";
    const brief = generateWithSource(makeResult([
      { ...conditionalSms, quotation: "Add SMS notifications" },
    ]), source);
    expect(brief.sections[0]?.items).toEqual([{
      text: "Add SMS notifications only if the client approves",
      quotation: "Add SMS notifications",
    }]);
    expect(brief.deliverables).toEqual([]);
  });

  it("formats brief as plain text", () => {
    const result = makeResult([confirmedDeliverable]);
    const brief = generateWithSource(result);
    const text = formatBriefAsText(brief);
    expect(text).toContain("e-commerce website");
    expect(text).toContain("# Project Brief");
  });

  it("returns empty text when no candidates", () => {
    const result = makeResult([]);
    const brief = generateWithSource(result);
    expect(brief.hasContent).toBe(false);
    expect(formatBriefAsText(brief)).toBe("No content available for brief generation.");
  });

  it("extracts deliverables for checklist", () => {
    const result = makeResult([confirmedDeliverable, confirmedBudget]);
    const brief = generateWithSource(result, "e-commerce website. Maximum budget ₹25,000.");
    expect(brief.deliverables.length).toBe(1);
    expect(brief.deliverables[0].text).toBe("e-commerce website");
    expect(brief.deliverables[0].quotation).toBe("e-commerce website");
  });
});
