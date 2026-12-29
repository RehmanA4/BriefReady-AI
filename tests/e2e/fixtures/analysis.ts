import type { z } from "zod";
import type { AnalysisResponseSchema, ClassifiedRequirement } from "../../../src/domains/classification";
import type { ClarificationQuestion } from "../../../src/domains/clarification";

export const proposal = "Build a modern e-commerce website with five pages. It should have ten separate pages and online payments. Our maximum budget is ₹25,000. Deliver it ASAP. We will provide the logo.";
export const analysisPath = /\/api\/analyze\?mode=hybrid$/;

export function requirement(
  source: string,
  quotation: string,
  category: string,
  options: Partial<ClassifiedRequirement> = {},
): ClassifiedRequirement {
  const start = source.indexOf(quotation);
  if (start < 0) throw new Error("Fixture quotation missing from source");
  return {
    id: crypto.randomUUID(), quotation, description: quotation, category, start, end: start + quotation.length,
    classification: "confirmed", evidenceStrength: "strong", conflictStatus: null, reviewStatus: "pending",
    context: "none", reason: "Source evidence", provenance: "both", relatedIds: [],
    normalizedValue: null, operator: null, rawValue: null, unit: null, unverifiedInterpretation: null,
    ...options,
  };
}

export function responseFor(requirements: ClassifiedRequirement[]): z.input<typeof AnalysisResponseSchema> {
  const confirmedCount = requirements.filter((row) => row.classification === "confirmed").length;
  return {
    requirements, missingDecisions: [],
    questionnaire: {
      questions: [], plainText: "No clarification questions.",
      metadata: { totalQuestions: 0, blockerCount: 0, highCount: 0, mediumCount: 0, lowCount: 0, degradedMode: false },
    },
    metadata: {
      mode: "hybrid", totalCandidates: requirements.length, confirmedCount, unclearCount: requirements.length - confirmedCount,
      missingCount: 0, processedAt: "2026-12-28T12:00:00.000Z", degradedMode: false, warnings: [],
    },
  };
}

export const proposalResponse = responseFor([
  requirement(proposal, "e-commerce website", "deliverable"),
  requirement(proposal, "online payments", "functional-feature"),
  requirement(proposal, "₹25,000", "budget", {
    description: "Maximum budget ₹25,000", normalizedValue: 25000, operator: "maximum", unit: "INR",
  }),
  requirement(proposal, "We will provide the logo", "stakeholder-responsibility"),
  requirement(proposal, "five pages", "numeric-quantity", { classification: "unclear", conflictStatus: "open" }),
  requirement(proposal, "ten separate pages", "numeric-quantity", { classification: "unclear", conflictStatus: "open" }),
  requirement(proposal, "modern", "vague-terminology", { classification: "unclear" }),
  requirement(proposal, "ASAP", "timeline", { classification: "unclear" }),
]);

const paymentDecision = {
  id: crypto.randomUUID(),
  decision: "Payment gateway selection",
  whyRequired: "Gateway selection affects checkout integration.",
  suggestedQuestion: "Which payment gateway should checkout use?",
  source: "semantic",
  classification: "missing",
  reviewStatus: "pending",
  conflictStatus: null,
  evidenceStrength: "weak",
  quotation: null,
  start: null,
  end: null,
} satisfies (typeof proposalResponse.missingDecisions)[number];

const scope = proposalResponse.requirements.find(({ quotation }) => quotation === "five pages")!;
const tenPages = proposalResponse.requirements.find(({ quotation }) => quotation === "ten separate pages")!;
const deadline = proposalResponse.requirements.find(({ quotation }) => quotation === "ASAP")!;
const questions: ClarificationQuestion[] = [
  {
    id: crypto.randomUUID(), priority: "blocker", category: "scope", source: "conflict-hint",
    question: "Should the website have five pages or ten?",
    reason: "The request specifies two different page counts.",
    relatedIds: [scope.id, tenPages.id], quotation: scope.quotation, start: scope.start, end: scope.end,
  },
  {
    id: crypto.randomUUID(), priority: "high", category: "technical", source: "missing-decision",
    question: paymentDecision.suggestedQuestion, reason: paymentDecision.whyRequired,
    relatedIds: [paymentDecision.id], quotation: null, start: null, end: null,
  },
  {
    id: crypto.randomUUID(), priority: "medium", category: "deadline", source: "unclear-requirement",
    question: "What delivery date should we plan for?", reason: "ASAP gives no specific date.",
    relatedIds: [deadline.id], quotation: deadline.quotation, start: deadline.start, end: deadline.end,
  },
  {
    id: crypto.randomUUID(), priority: "low", category: "acceptance", source: "unclear-requirement",
    question: "Which visual references should we use?", reason: "The preferred style is unspecified.",
    relatedIds: [], quotation: "forged", start: proposal.indexOf("modern"), end: proposal.indexOf("modern") + "forged".length,
  },
];

export const questionnaireResponse: typeof proposalResponse = {
  ...proposalResponse,
  missingDecisions: [paymentDecision],
  metadata: { ...proposalResponse.metadata, missingCount: 1 },
  questionnaire: {
    questions: [...questions].reverse(),
    plainText: ["Client clarification questions", "", ...questions.map(({ question }, index) => `${index + 1}. ${question}`)].join("\n"),
    metadata: { totalQuestions: 4, blockerCount: 1, highCount: 1, mediumCount: 1, lowCount: 1, degradedMode: false },
  },
};
