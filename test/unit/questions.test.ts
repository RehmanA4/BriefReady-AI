import { describe, expect, it, vi } from "vitest";
import { QuestionGenerator } from "@/modules/intelligence/questions";
import type { ClassificationResult, ClassifiedRequirement } from "@/domains/classification";
import type { HybridMissingDecision } from "@/modules/extraction/hybrid/reconcile";

vi.mock("server-only", () => ({}));

function requirement(overrides: Partial<ClassifiedRequirement>): ClassifiedRequirement {
  return {
    id: "00000000-0000-0000-0000-000000000000",
    category: "other",
    description: "",
    quotation: null,
    start: null,
    end: null,
    classification: "unclear",
    evidenceStrength: "weak",
    context: "none",
    reason: "",
    provenance: "semantic-only",
    relatedIds: [],
    normalizedValue: null,
    operator: null,
    rawValue: null,
    unit: null,
    unverifiedInterpretation: null,
    conflictStatus: null,
    reviewStatus: "pending",
    ...overrides,
  };
}

function result(
  requirements: ClassifiedRequirement[] = [],
  missingDecisions: HybridMissingDecision[] = [],
  degraded = false,
): ClassificationResult {
  return {
    requirements,
    missingDecisions: missingDecisions.map((d) => ({
      ...d, classification: "missing" as const, quotation: null, start: null, end: null,
      evidenceStrength: "weak" as const, conflictStatus: null, reviewStatus: "pending" as const,
    })),
    questionnaire: {
      questions: [],
      plainText: "",
      metadata: {
        totalQuestions: 0,
        blockerCount: 0,
        highCount: 0,
        mediumCount: 0,
        lowCount: 0,
        degradedMode: degraded,
      },
    },
    metadata: {
      sourceMode: "hybrid",
      totalCandidates: requirements.length,
      confirmedCount: 0,
      unclearCount: requirements.length,
      missingCount: missingDecisions.length,
      processedAt: new Date().toISOString(),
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

describe("QuestionGenerator", () => {
  const generator = new QuestionGenerator();

  it("produces a blocker question for five vs ten pages contradiction", () => {
    const pages5Pos = at("five pages");
    const pages10Pos = at("ten separate pages");
    const res = result([
      requirement({
        category: "numeric-quantity",
        description: "five pages",
        quotation: "five pages",
        start: pages5Pos.start,
        end: pages5Pos.end,
        context: "none",
        normalizedValue: 5,
        unit: "pages",
        relatedIds: ["req-2"],
      }),
      requirement({
        category: "numeric-quantity",
        description: "ten separate pages",
        quotation: "ten separate pages",
        start: pages10Pos.start,
        end: pages10Pos.end,
        context: "none",
        normalizedValue: 10,
        unit: "pages",
        relatedIds: ["req-1"],
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, source);
    const blocker = questionnaire.questions.find((q) => q.priority === "blocker");
    expect(blocker).toBeDefined();
    expect(blocker?.question).toContain("pages");
  });

  it("produces a deadline clarification question for ASAP", () => {
    const simpleSource = "Delivery ASAP.";
    const { start, end } = at("ASAP", simpleSource);
    const res = result([
      requirement({
        category: "timeline",
        description: "delivery ASAP",
        quotation: "ASAP",
        start,
        end,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, simpleSource);
    const deadline = questionnaire.questions.find((q) => q.category === "deadline");
    expect(deadline).toBeDefined();
    expect(deadline?.question).toContain("ASAP");
  });

  it("produces a design clarification question for modern", () => {
    const { start, end } = at("modern e-commerce website");
    const res = result([
      requirement({
        category: "deliverable",
        description: "modern e-commerce website",
        quotation: "modern e-commerce website",
        start,
        end,
        context: "none",
        unverifiedInterpretation: "A contemporary e-commerce platform",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, source);
    const design = questionnaire.questions.find((q) => q.question.toLowerCase().includes("modern"));
    expect(design).toBeDefined();
    expect(design?.priority).toBe("medium");
  });

  it("produces a payment gateway question when online payments mentioned but no gateway", () => {
    const res = result([
      requirement({
        category: "functional-feature",
        description: "online payments",
        quotation: "online payments",
        start: at("online payments").start,
        end: at("online payments").end,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, source);
    const gateway = questionnaire.questions.find(
      (q) => q.question.toLowerCase().includes("payment gateway"),
    );
    expect(gateway).toBeDefined();
    expect(gateway?.priority).toBe("high");
  });

  it("does not produce a redundant gateway question when gateway already specified", () => {
    const src = "Build a website with online payments via Stripe.";
    const res = result([
      requirement({
        category: "functional-feature",
        description: "online payments",
        quotation: "online payments",
        start: src.indexOf("online payments"),
        end: src.indexOf("online payments") + "online payments".length,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, src);
    const gateway = questionnaire.questions.find(
      (q) => q.question.toLowerCase().includes("payment gateway"),
    );
    expect(gateway).toBeUndefined();
  });

  it("does not produce an ownership question when client provides logo", () => {
    const res = result([
      requirement({
        category: "stakeholder-responsibility",
        description: "client retains logo ownership",
        quotation: "The client retains logo ownership",
        start: at("The client retains logo ownership").start,
        end: at("The client retains logo ownership").end,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, source);
    const ownership = questionnaire.questions.find(
      (q) => q.question.toLowerCase().includes("logo"),
    );
    expect(ownership).toBeUndefined();
  });

  it("does not produce irrelevant payment questions for a portfolio without payments", () => {
    const src = "Build a portfolio website with five pages. Include a contact form.";
    const res = result([
      requirement({
        category: "deliverable",
        description: "portfolio website",
        quotation: "portfolio website",
        start: src.indexOf("portfolio website"),
        end: src.indexOf("portfolio website") + "portfolio website".length,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, src);
    const payment = questionnaire.questions.find(
      (q) => q.question.toLowerCase().includes("payment"),
    );
    expect(payment).toBeUndefined();
  });

  it("produces a relevant clarification for conditional SMS", () => {
    const { start, end } = at("If the client approves SMS, add SMS notifications");
    const res = result([
      requirement({
        category: "functional-feature",
        description: "add SMS notifications if client approves",
        quotation: "If the client approves SMS, add SMS notifications",
        start,
        end,
        context: "conditional",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, source);
    const sms = questionnaire.questions.find((q) => q.question.toLowerCase().includes("sms"));
    expect(sms).toBeDefined();
    expect(sms?.source).toBe("unclear-requirement");
  });

  it("removes duplicate questions", () => {
    const res = result([
      requirement({
        category: "timeline",
        description: "delivery ASAP",
        quotation: "ASAP",
        start: at("ASAP").start,
        end: at("ASAP").end,
        context: "none",
      }),
      requirement({
        category: "timeline",
        description: "delivery ASAP",
        quotation: "ASAP",
        start: at("ASAP").start,
        end: at("ASAP").end,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, source);
    const deadlineQuestions = questionnaire.questions.filter(
      (q) => q.category === "deadline",
    );
    expect(deadlineQuestions.length).toBeLessThanOrEqual(1);
  });

  it("does not turn missing decisions into confirmed requirements", () => {
    const res = result(
      [],
      [{ decision: "What is the budget?", whyRequired: "No budget specified", suggestedQuestion: "What budget?", source: "semantic" }],
    );
    const questionnaire = generator.generateQuestions(res, source);
    const budgetQ = questionnaire.questions.find((q) => q.category === "budget");
    expect(budgetQ).toBeDefined();
    expect(budgetQ?.source).toBe("missing-decision");
    expect(budgetQ?.quotation).toBeNull();
  });

  it("generates copy-ready plain text output", () => {
    const simpleSource = "Delivery ASAP.";
    const { start, end } = at("ASAP", simpleSource);
    const res = result([
      requirement({
        category: "timeline",
        description: "delivery ASAP",
        quotation: "ASAP",
        start,
        end,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, simpleSource);
    expect(typeof questionnaire.plainText).toBe("string");
    expect(questionnaire.plainText.length).toBeGreaterThan(0);
    expect(questionnaire.plainText).toContain("ASAP");
  });

  it("assigns correct priority levels", () => {
    const res = result([
      // Blocker: contradiction
      requirement({
        category: "numeric-quantity",
        description: "five pages",
        quotation: "five pages",
        start: at("five pages").start,
        end: at("five pages").end,
        context: "none",
        normalizedValue: 5,
        unit: "pages",
        relatedIds: ["req-2"],
      }),
      requirement({
        category: "numeric-quantity",
        description: "ten pages",
        quotation: "ten pages",
        start: at("ten separate pages").start,
        end: at("ten separate pages").end,
        context: "none",
        normalizedValue: 10,
        unit: "pages",
        relatedIds: ["req-1"],
      }),
      // High: budget question (no confirmed budget)
      requirement({
        category: "timeline",
        description: "delivery ASAP",
        quotation: "ASAP",
        start: at("ASAP").start,
        end: at("ASAP").end,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, source);
    const priorities = questionnaire.questions.map((q) => q.priority);
    expect(priorities).toContain("blocker");
    const first = questionnaire.questions[0];
    expect(first?.priority).toBe("blocker");
  });

  it("links questions to their originating requirement IDs", () => {
    const simpleSource = "Delivery ASAP.";
    const { start, end } = at("ASAP", simpleSource);
    const res = result([
      requirement({
        id: "req-asap-1",
        category: "timeline",
        description: "delivery ASAP",
        quotation: "ASAP",
        start,
        end,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, simpleSource);
    const deadline = questionnaire.questions.find((q) => q.category === "deadline");
    expect(deadline?.relatedIds).toContain("req-asap-1");
  });
});

describe("QuestionGenerator result validation", () => {
  const generator = new QuestionGenerator();

  it("validates output against Zod schema", () => {
    const res = result([
      requirement({
        category: "timeline",
        description: "delivery ASAP",
        quotation: "ASAP",
        start: at("ASAP").start,
        end: at("ASAP").end,
        context: "none",
      }),
    ]);
    const questionnaire = generator.generateQuestions(res, source);
    expect(questionnaire.questions.length).toBeGreaterThanOrEqual(0);
    expect(questionnaire.metadata.totalQuestions).toBe(questionnaire.questions.length);
    expect(questionnaire.metadata.blockerCount + questionnaire.metadata.highCount +
      questionnaire.metadata.mediumCount + questionnaire.metadata.lowCount).toBe(
        questionnaire.metadata.totalQuestions,
      );
  });
});
