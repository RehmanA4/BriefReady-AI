import "server-only";

import { randomUUID } from "node:crypto";
import type { ClassificationResult, ClassifiedRequirement } from "@/domains/classification";
import {
  ClarificationQuestion,
  QuestionnaireResult,
  QuestionnaireResultSchema,
  QuestionCategory,
  QuestionPriority,
  priorityOrder,
} from "@/domains/clarification";
import type { HybridMissingDecision } from "@/modules/extraction/hybrid/reconcile";

const VAGUE_TERMS = [
  "modern", "simple", "user-friendly", "fast", "scalable", "secure",
  "professional", "responsive", "affordable", "high quality",
  "ASAP", "soon", "urgently",
];

function normalized(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function hasTerm(source: string, term: string): boolean {
  return source.toLowerCase().includes(term.toLowerCase());
}

function uniqueQuestions(questions: ClarificationQuestion[]): ClarificationQuestion[] {
  const seen = new Set<string>();
  const out: ClarificationQuestion[] = [];
  for (const q of questions) {
    const key = normalized(q.question);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

function sortByPriority(questions: ClarificationQuestion[]): ClarificationQuestion[] {
  return [...questions].sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
}

function renderPlainText(questions: ClarificationQuestion[]): string {
  if (questions.length === 0) return "No clarification questions.";
  const lines = questions.map(
    (q, i) => `${i + 1}. [${q.priority.toUpperCase()}] ${q.question}  (${q.reason})`,
  );
  return lines.join("\n");
}

export class QuestionGenerator {
  /**
   * Generates clarification questions from classification results.
   * Questions are deterministic, deduplicated, and prioritized.
   * Never fabricates quotations for missing decisions.
   */
  generateQuestions(result: ClassificationResult, source: string): QuestionnaireResult {
    const questions: ClarificationQuestion[] = [];

    // 1. Missing decisions → questions
    for (const decision of result.missingDecisions) {
      const q = this.questionFromMissingDecision(decision);
      if (q) questions.push(q);
    }

    // 2. Unclear requirements → questions
    for (const req of result.requirements) {
      if (req.classification !== "unclear") continue;
      const q = this.questionFromUnclear(req);
      if (q) questions.push(q);
    }

    // 3. Conflict hints (value disagreements) → blocker questions
    for (const req of result.requirements) {
      if (req.conflictStatus === "open" || req.relatedIds.length > 0) {
        const q = this.questionFromConflict(req);
        if (q) questions.push(q);
      }
    }

    // 4. Deterministic project-context rules
    const contextQuestions = this.contextQuestions(source, result);
    questions.push(...contextQuestions);

    const deduped = uniqueQuestions(questions);
    const sorted = sortByPriority(deduped);
    const plainText = renderPlainText(sorted);

    const resultOut: QuestionnaireResult = {
      questions: sorted,
      plainText,
      metadata: {
        totalQuestions: sorted.length,
        blockerCount: sorted.filter((q) => q.priority === "blocker").length,
        highCount: sorted.filter((q) => q.priority === "high").length,
        mediumCount: sorted.filter((q) => q.priority === "medium").length,
        lowCount: sorted.filter((q) => q.priority === "low").length,
        degradedMode: result.metadata.degradedMode,
      },
    };

    return QuestionnaireResultSchema.parse(resultOut);
  }

  /* ── Missing decisions ── */

  private questionFromMissingDecision(
    decision: HybridMissingDecision,
  ): ClarificationQuestion | null {
    const d = decision.decision.trim();
    if (!d) return null;

    const category = this.categorizeMissingDecision(d);
    const priority = this.priorityForMissingDecision(d);

    return {
      id: randomUUID(),
      category,
      question: decision.suggestedQuestion ?? this.defaultQuestionForDecision(d),
      priority,
      reason: decision.whyRequired || "Missing decision required before scope can be finalized.",
      source: "missing-decision",
      relatedIds: [],
      quotation: null,
      start: null,
      end: null,
    };
  }

  private categorizeMissingDecision(decision: string): QuestionCategory {
    const d = decision.toLowerCase();
    if (/\b(deadline|deliver|by |date|timeline|schedule|when)\b/.test(d)) return "deadline";
    if (/\b(budget|cost|price|₹|\$|€|£|spend|afford)\b/.test(d)) return "budget";
    if (/\b(logo|image|asset|content|copy|owner|provide|client)\b/.test(d)) return "ownership";
    if (/\b(scope|include|feature|deliverable|what|build|create)\b/.test(d)) return "scope";
    if (/\b(acceptance|criteria|approve|sign.?off|done|complete)\b/.test(d)) return "acceptance";
    if (/\b(technical|stack|framework|platform|integration|gateway|api)\b/.test(d)) return "technical";
    return "feature";
  }

  private priorityForMissingDecision(decision: string): QuestionPriority {
    const d = decision.toLowerCase();
    if (/\b(budget|cost|deadline|deliver|by |date|scope)\b/.test(d)) return "high";
    if (/\b(ownership|logo|image|content)\b/.test(d)) return "medium";
    return "medium";
  }

  private defaultQuestionForDecision(decision: string): string {
    const d = decision.trim();
    if (!d.endsWith("?")) return `${d}?`;
    return d;
  }

  /* ── Unclear requirements ── */

  private questionFromUnclear(
    req: ClassifiedRequirement,
  ): ClarificationQuestion | null {
    const desc = req.description.trim();
    if (!desc) return null;

    // Negated statements don't need clarification questions — they are constraints, not questions.
    if (req.context === "negated") return null;

    // Conditional statements need clarification about the condition.
    if (req.context === "conditional") {
      return {
        id: randomUUID(),
        category: "feature",
        question: `What conditions must be met for "${desc}"?`,
        priority: "medium",
        reason: "Conditional requirement needs its trigger condition clarified.",
        source: "unclear-requirement",
        relatedIds: [req.id],
        quotation: req.quotation,
        start: req.start,
        end: req.end,
      };
    }

  // Vague terms need clarification.
  const descLower = desc.toLowerCase();
  const vagueTerm = VAGUE_TERMS.find((t) => descLower.includes(t.toLowerCase()));
  if (vagueTerm || req.unverifiedInterpretation) {
    const deadlineTerms = ["asap", "soon", "urgently"];
    const category = deadlineTerms.includes((vagueTerm ?? "").toLowerCase()) ? "deadline" : "feature";
    return {
      id: randomUUID(),
      category,
      question: `What specifically does "${desc}" mean in this context?`,
      priority: "medium",
      reason: `Vague wording "${vagueTerm ?? desc}" requires clarification.`,
      source: "unclear-requirement",
      relatedIds: [req.id],
      quotation: req.quotation,
      start: req.start,
      end: req.end,
    };
  }

    // Unclear requirements without a verified quotation need source clarification.
    if (!req.quotation) {
      return {
        id: randomUUID(),
        category: "scope",
        question: `Can you confirm the source text for "${desc}"?`,
        priority: "high",
        reason: "Requirement lacks a verified source quotation.",
        source: "unclear-requirement",
        relatedIds: [req.id],
        quotation: null,
        start: null,
        end: null,
      };
    }

    return null;
  }

  /* ── Conflict hints ── */

  private questionFromConflict(
    req: ClassifiedRequirement,
  ): ClarificationQuestion | null {
    const desc = req.description.trim();
    if (!desc) return null;

    const related = req.relatedIds.length > 0 ? `with ${req.relatedIds.join(", ")}` : "";
    return {
      id: randomUUID(),
      category: "scope",
      question: `Which value should be used for "${desc}"${related}?`,
      priority: "blocker",
      reason: "Conflicting source values must be resolved before scope is finalized.",
      source: "conflict-hint",
      relatedIds: [req.id, ...req.relatedIds],
      quotation: req.quotation,
      start: req.start,
      end: req.end,
    };
  }

  /* ── Deterministic project-context rules ── */

  private contextQuestions(
    source: string,
    result: ClassificationResult,
  ): ClarificationQuestion[] {
    const questions: ClarificationQuestion[] = [];

    // Budget question: only if no confirmed budget exists
    const hasConfirmedBudget = result.requirements.some(
      (r) => r.classification === "confirmed" &&
        (r.category === "budget" || r.category === "monetary-constraint") &&
        r.normalizedValue !== null,
    );
    if (!hasConfirmedBudget && !hasTerm(source, "budget") && !hasTerm(source, "₹") &&
        !hasTerm(source, "$") && !hasTerm(source, "€") && !hasTerm(source, "£")) {
      questions.push({
        id: randomUUID(),
        category: "budget",
        question: "What is the budget for this project?",
        priority: "high",
        reason: "No budget constraint was found in the source text.",
        source: "missing-decision",
        relatedIds: [],
        quotation: null,
        start: null,
        end: null,
      });
    }

    // Deadline question: only if no confirmed deadline exists
    const hasConfirmedDeadline = result.requirements.some(
      (r) => r.classification === "confirmed" &&
        (r.category === "timeline" || r.category === "date-timeline"),
    );
    const hasASAP = /\bASAP\b|soon\b|urgently\b/i.test(source);
    if (!hasConfirmedDeadline && !hasASAP) {
      questions.push({
        id: randomUUID(),
        category: "deadline",
        question: "What is the delivery deadline?",
        priority: "high",
        reason: "No delivery deadline was found in the source text.",
        source: "missing-decision",
        relatedIds: [],
        quotation: null,
        start: null,
        end: null,
      });
    }

    // Ownership question: only if deliverable mentioned but no ownership specified
    const hasDeliverable = /\b(website|web app|application|portal|e-commerce)\b/i.test(source);
    const hasOwnership = /\b(?:we|client) (?:will )?(?:provide|supply|own)\b/i.test(source) ||
      /\b(?:client|we) (?:retains|keeps|owns)\b/i.test(source);
    if (hasDeliverable && !hasOwnership) {
      questions.push({
        id: randomUUID(),
        category: "ownership",
        question: "Who will provide the project assets (logo, images, content)?",
        priority: "medium",
        reason: "Deliverable mentioned but content ownership not specified.",
        source: "missing-decision",
        relatedIds: [],
        quotation: null,
        start: null,
        end: null,
      });
    }

    // Payment gateway question: only when online payments mentioned but no gateway specified
    const hasPayments = /\b(online payments?|payment|payments)\b/i.test(source);
    const hasGateway = /\b(stripe|paypal|gateway|merchant|processor)\b/i.test(source);
    if (hasPayments && !hasGateway) {
      questions.push({
        id: randomUUID(),
        category: "technical",
        question: "Which payment gateway should be integrated?",
        priority: "high",
        reason: "Online payments mentioned but no payment gateway specified.",
        source: "missing-decision",
        relatedIds: [],
        quotation: null,
        start: null,
        end: null,
      });
    }

    // Acceptance criteria: only if deliverable mentioned but no acceptance criteria
    const hasAcceptance = /\b(acceptance|criteria|approve|sign.?off|done|complete|definition of done)\b/i.test(source);
    if (hasDeliverable && !hasAcceptance) {
      questions.push({
        id: randomUUID(),
        category: "acceptance",
        question: "What are the acceptance criteria for this deliverable?",
        priority: "medium",
        reason: "Deliverable mentioned but no acceptance criteria specified.",
        source: "missing-decision",
        relatedIds: [],
        quotation: null,
        start: null,
        end: null,
      });
    }

    return questions;
  }
}
