import "server-only";

import { randomUUID } from "node:crypto";
import { ClassificationResultSchema, type ClassificationResult, type ClassifiedRequirement } from "@/domains/classification";
import { matchesSourceQuotation } from "@/domains/offsets";
import type { HybridCandidate, HybridExtractionResult } from "@/modules/extraction/hybrid/reconcile";
import { HybridExtractionPipeline } from "@/modules/extraction/hybrid/pipeline";
import { reconcileCandidates } from "@/modules/extraction/hybrid/reconcile";
import { extractMonetaryConstraints } from "@/modules/extraction/deterministic/monetary";
import { sourceClause } from "@/modules/extraction/deterministic/context";
import { ExtractionService } from "@/modules/extraction/service";
import { isAsserted, literalFacts, sourceContext, vagueWording, type Anchor } from "./source-facts";
import { QuestionGenerator } from "./questions";

type AnalysisInput = Pick<HybridExtractionResult, "candidates" | "missingDecisions"> & {
  metadata: Pick<HybridExtractionResult["metadata"], "degradedMode" | "warnings" | "semantic" | "semanticFailure"> & {
    mode: ClassificationResult["metadata"]["sourceMode"];
  };
};

function verify(source: string, { quotation, start, end, provenance }: HybridCandidate): Anchor | null {
  if (quotation === null || start === null || end === null ||
      !matchesSourceQuotation(source, { start, end }, quotation)) return null;
  if (provenance !== "deterministic-only" &&
      (source.indexOf(quotation) !== start || source.indexOf(quotation, start + 1) >= 0)) return null;
  return { quotation, start, end };
}

function overlaps(a: Anchor, b: Anchor) {
  return a.start < b.end && b.start < a.end;
}

function contains(outer: Anchor, inner: Anchor) {
  return outer.start <= inner.start && inner.end <= outer.end;
}

export class AnalysisService {
  analyze(result: AnalysisInput, source: string): ClassificationResult {
    const facts = literalFacts(source);
    const money = extractMonetaryConstraints(source);
    const requirements: ClassifiedRequirement[] = [];
    const confirmedAnchors = new Set<string>();
    const verified = result.candidates.map((candidate) => ({ candidate, anchor: verify(source, candidate) }));
    const disputed = verified.filter(({ candidate, anchor }) => anchor && candidate.relationships.length > 0);

    for (const { candidate, anchor } of verified) {
      const { id, category, provenance } = candidate;
      const context = anchor ? sourceContext(source, anchor) : "none";
      const isValue = ["quantity", "numeric-quantity", "budget", "monetary-constraint"].includes(category);
      const relatedIds = new Set(candidate.relationships.map(({ targetId }) => targetId));
      if (anchor) {
        for (const peer of disputed) {
          if (isValue && peer.anchor && overlaps(anchor, peer.anchor)) {
            for (const link of peer.candidate.relationships) {
              if (link.targetId !== id) relatedIds.add(link.targetId);
            }
          }
        }
      }
      const conflictStatus = relatedIds.size > 0 ? "open" : null;
      const sourceText = anchor?.quotation ?? null;
      const explicit = provenance === "deterministic-only" || candidate.explicitness === "explicit";
      const eligible = anchor !== null && conflictStatus === null && isAsserted(source, anchor);
      const budget = anchor && ["budget", "monetary-constraint"].includes(category)
        ? money.filter((rule) => contains(anchor, rule)) : [];
      const [rule] = budget;
      const provenBudget = budget.length === 1 && rule.operator === "maximum" && isAsserted(source, rule) &&
        /\b(?:budget|(?:can|will) spend (?:a )?(?:maximum|max|at most)(?: of)?)\b/i.test(sourceClause(source, rule.start, rule.end));
      const matched = anchor && eligible ? facts.filter((fact) =>
        fact.category === category && contains(anchor, fact) &&
        (!fact.direct || !disputed.some((peer) => peer.anchor && overlaps(fact, peer.anchor))) &&
        (explicit || category === "deliverable" || (fact.direct && candidate.explicitness === "ambiguous"))) : [];
      const normalizedValue = budget.length === 1 ? rule.normalizedValue
        : anchor && provenance !== "semantic-only" ? candidate.normalizedValue : null;
      const interpretationParts = [candidate.description === sourceText ? null : candidate.description, candidate.proposedInterpretation]
        .filter((part): part is string => Boolean(part?.trim()));
      const unverifiedInterpretation = provenance === "deterministic-only" ? null
        : [...new Set(interpretationParts)].join(" ").slice(0, 4_000) || null;

      const row: ClassifiedRequirement = {
        id, category, description: sourceText?.slice(0, 2_000) ?? "Unverified interpretation",
        quotation: sourceText, start: anchor?.start ?? null, end: anchor?.end ?? null,
        classification: "unclear", evidenceStrength: anchor ? provenance === "semantic-only" ? "moderate" : "strong" : "weak",
        context, conflictStatus, reviewStatus: "pending", provenance, relatedIds: [...relatedIds],
        normalizedValue, rawValue: anchor ? rule?.rawValue ?? (provenance === "semantic-only" ? null : candidate.rawValue) : null,
        unit: anchor ? rule?.unit ?? (provenance === "semantic-only" ? null : candidate.unit) : null,
        operator: anchor ? rule?.operator ?? (provenance === "semantic-only" ? null : candidate.operator) : null,
        reason: !anchor ? "Quotation has no verified source anchor"
          : conflictStatus === "open" ? "Conflicting source values await review"
          : context === "negated" ? "Negated source statement"
          : context === "conditional" ? "Conditional source statement"
          : vagueWording.test(sourceText ?? "") ? "Vague wording requires clarification"
          : "Source quotation retained for review of its interpretation",
        unverifiedInterpretation,
      };

      const budgetAgrees = candidate.normalizedValue === null || candidate.normalizedValue === rule?.normalizedValue;
      const budgetConfirmed = eligible && explicit && provenBudget && budgetAgrees;
      const confirmed = budgetConfirmed ? [rule] : matched;
      if (confirmed.length === 0) {
        requirements.push(row);
        continue;
      }

      const projected = !budgetConfirmed && !confirmed.some(({ quotation }) => quotation === sourceText) &&
        (vagueWording.test(sourceText ?? "") || /\b\w+ pages?\b/i.test(sourceText ?? ""));
      if (projected) requirements.push(row);
      for (const [index, fact] of confirmed.entries()) {
        const key = `${category}:${fact.start}:${fact.end}`;
        if (confirmedAnchors.has(key)) continue;
        confirmedAnchors.add(key);
        requirements.push({
          ...row, id: projected || index > 0 ? randomUUID() : id,
          description: budgetConfirmed ? `Maximum budget ${fact.quotation}` : fact.quotation,
          quotation: fact.quotation, start: fact.start, end: fact.end,
          classification: "confirmed", evidenceStrength: "strong",
          reason: budgetConfirmed ? "Explicit budget cap verified by the currency rule" : "Literal assertion verified by a limited source rule",
        });
      }
    }

    // A wide or mistyped candidate can cover a narrower, independently asserted deliverable.
    for (const fact of facts) {
      const key = `${fact.category}:${fact.start}:${fact.end}`;
      if (result.metadata.mode !== "hybrid" || fact.category !== "deliverable" || confirmedAnchors.has(key) ||
          !verified.some(({ anchor }) => anchor && contains(anchor, fact))) continue;
      confirmedAnchors.add(key);
      requirements.push({
        ...fact, id: randomUUID(), description: fact.quotation, classification: "confirmed",
        evidenceStrength: "strong", context: "none", conflictStatus: null, reviewStatus: "pending",
        provenance: "deterministic-only", relatedIds: [], normalizedValue: null, operator: null,
        rawValue: null, unit: null, unverifiedInterpretation: null,
        reason: "Literal deliverable verified separately from the wider candidate",
      });
    }

    const confirmedBudget = requirements.some(({ classification, operator }) => classification === "confirmed" && operator === "maximum");
    const missingDecisions = result.missingDecisions.filter(({ decision }) => !confirmedBudget ||
      !/^\s*(?:what (?:is|will be) the |the )?(?:(?:final|maximum|total) (?:project )?|project )budget(?:\s+for\s+the\s+(?:[\w-]+\s+){0,3}(?:project|website|application))?[?.\s]*$/i.test(decision))
      .map((decision) => ({
      ...decision, id: randomUUID(), classification: "missing" as const, quotation: null, start: null, end: null,
      evidenceStrength: "weak" as const, conflictStatus: null, reviewStatus: "pending" as const,
      }));
    const confirmedCount = requirements.filter((requirement) => requirement.classification === "confirmed").length;

    const analysis = {
      requirements,
      missingDecisions,
      metadata: {
        sourceMode: result.metadata.mode, totalCandidates: requirements.length, confirmedCount,
        unclearCount: requirements.length - confirmedCount, missingCount: missingDecisions.length,
        processedAt: new Date().toISOString(), degradedMode: result.metadata.degradedMode,
        warnings: result.metadata.warnings, upstream: result.metadata.semantic?.upstream,
        semanticFailure: result.metadata.semanticFailure,
      },
    };
    return ClassificationResultSchema.parse({
      ...analysis, questionnaire: new QuestionGenerator().generateQuestions(analysis, source),
    });
  }

  async analyzeSource(source: string, signal?: AbortSignal, mode: "hybrid" | "semantic" = "hybrid") {
    if (mode === "hybrid") return this.analyze(await new HybridExtractionPipeline().extract(source, signal), source);

    const semantic = await new ExtractionService().extract(source, signal);
    const degradedMode = semantic.metadata.provider === "mock";
    const { candidates, missingDecisions } = reconcileCandidates(semantic, {
      candidates: [], metadata: { method: "deterministic", ruleCount: 0, inputSize: source.length,
        candidateCount: 0, processedAt: semantic.metadata.processedAt, truncated: false },
    }, source);
    return this.analyze({
      candidates, missingDecisions, metadata: {
        mode: "semantic", degradedMode, warnings: semantic.metadata.warnings, semantic: semantic.metadata,
      },
    }, source);
  }
}
