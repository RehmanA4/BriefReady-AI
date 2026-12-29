import "server-only";

import { randomUUID } from "node:crypto";
import type { ExtractionCandidate, ExtractionResponse } from "@/domains/extraction";
import type { DeterministicCandidate, DeterministicExtractionResult } from "@/domains/deterministic";
import { matchesSourceQuotation } from "@/domains/offsets";
import type { ConditionalContext, ConstraintOperator } from "@/domains/deterministic";
import { detectSourceContext } from "@/modules/extraction/deterministic/context";
import type { ExtractionService } from "@/modules/extraction/service";
import type { AiErrorCode } from "@/server/ai/provider";

export type CandidateProvenance = "semantic-only" | "deterministic-only" | "both";

export interface HybridCandidate {
  id: string;
  category: string;
  description: string;
  quotation: string | null;
  start: number | null;
  end: number | null;
  provenance: CandidateProvenance;
  deterministicIds: string[];
  semanticIds: string[];
  normalizedValue: string | number | null;
  operator: ConstraintOperator | null;
  context: ConditionalContext;
  rawValue: string | null;
  unit: string | null;
  methods: string[];
  ruleIds: string[];
  contextText: string | null;
  explicitness?: ExtractionCandidate["explicitness"];
  proposedInterpretation?: string | null;
  ambiguityExplanation?: string | null;
  suggestedClarification?: string | null;
  structuredValue?: ExtractionCandidate["structuredValue"];
  relationships: Array<{ targetId: string; relationship: "value-disagreement"; reason: string }>;
}

type SemanticResult = Omit<ExtractionResponse, "candidates"> & {
  candidates: Array<ExtractionCandidate & { id?: string }>;
};

export interface HybridMissingDecision {
  decision: string;
  whyRequired: string;
  suggestedQuestion: string | null;
  source: "semantic";
}

export interface HybridExtractionResult {
  candidates: HybridCandidate[];
  missingDecisions: HybridMissingDecision[];
  metadata: {
    mode: "hybrid" | "degraded-deterministic-only";
    semanticCandidateCount: number;
    deterministicCandidateCount: number;
    reconciledCandidateCount: number;
    duplicateCount: number;
    disagreementCount: number;
    semanticProcessingDurationMs: number | null;
    deterministicProcessingDurationMs: number;
    totalProcessingDurationMs: number;
    degradedMode: boolean;
    warnings: string[];
    semantic?: Awaited<ReturnType<ExtractionService["extract"]>>["metadata"];
    semanticFailure?: { code: AiErrorCode; upstreamStatus?: number };
  };
}

const categories: Partial<Record<DeterministicCandidate["category"], ExtractionCandidate["category"]>> = {
  "monetary-constraint": "budget",
  "numeric-quantity": "quantity",
  "date-timeline": "timeline",
};

function modelCandidate(candidate: SemanticResult["candidates"][number], source: string): HybridCandidate {
  const { id = randomUUID(), quotation, category, description, explicitness, proposedInterpretation,
    ambiguityExplanation, suggestedClarification, structuredValue } = candidate;
  const index = quotation === null ? -1 : source.indexOf(quotation);
  const exact = quotation !== null && matchesSourceQuotation(source, { start: index, end: index + quotation.length }, quotation);
  const unique = exact && quotation !== null && source.indexOf(quotation, index + 1) === -1;
  const start = unique ? index : null;
  const end = start !== null && quotation !== null ? start + quotation.length : null;
  return {
    id, category, description, quotation: exact ? quotation : null, start, end,
    explicitness, proposedInterpretation, ambiguityExplanation, suggestedClarification, structuredValue,
    provenance: "semantic-only", semanticIds: [id], deterministicIds: [],
    normalizedValue: typeof structuredValue === "string" || typeof structuredValue === "number" ? structuredValue : null,
    context: start === null || end === null ? "none" : detectSourceContext(source, start, end),
    operator: null, rawValue: null, unit: null, contextText: null,
    methods: ["semantic-ai"], ruleIds: [], relationships: [],
  };
}

function ruleCandidate(rule: DeterministicCandidate): HybridCandidate {
  const { id, category, quotation, start, end, normalizedValue, operator, context, rawValue, unit, method, ruleId, contextText } = rule;
  return {
    id, category, quotation, start, end, normalizedValue, operator, context, rawValue, unit, contextText,
    description: quotation, provenance: "deterministic-only", deterministicIds: [id], semanticIds: [],
    methods: [method], ruleIds: [ruleId], relationships: [],
  };
}

function valueKey(value: number | string | null) {
  return typeof value === "string" ? value.trim().replace(/(?<=\d),(?=\d)/g, "").toLowerCase() : String(value);
}

/** Merge only a uniquely anchored candidate with one compatible rule on that evidence. */
export function reconcileCandidates(semantic: SemanticResult, deterministic: DeterministicExtractionResult, source: string) {
  const used = new Set<string>();
  const candidates: HybridCandidate[] = [];
  for (const candidate of semantic.candidates) {
    const model = modelCandidate(candidate, source);
    const { start, end } = model;
    const supported = start === null || end === null ? [] : deterministic.candidates.filter((rule) =>
      categories[rule.category] === model.category && rule.start >= start && rule.end <= end &&
      rule.context === model.context && rule.operator !== "range",
    );
    const [rule] = supported;
    if (supported.length === 1 && !used.has(rule.id) &&
        (model.normalizedValue === null || rule.normalizedValue === null || valueKey(model.normalizedValue) === valueKey(rule.normalizedValue))) {
      used.add(rule.id);
      candidates.push({
        ...model, provenance: "both", deterministicIds: [rule.id], methods: ["semantic-ai", rule.method],
        normalizedValue: rule.normalizedValue, operator: rule.operator,
        rawValue: rule.rawValue, unit: rule.unit, ruleIds: [rule.ruleId], contextText: rule.contextText,
      });
    } else {
      candidates.push(model);
    }
  }
  for (const rule of deterministic.candidates) {
    if (!used.has(rule.id)) candidates.push(ruleCandidate(rule));
  }

  // These links flag differing comparable values for review. They do not resolve a conflict.
  let disagreements = 0;
  const comparable = candidates.filter((candidate) =>
    candidate.unit && candidate.context === "none" && candidate.normalizedValue !== null &&
    (candidate.category === "budget" || candidate.category === "monetary-constraint" ||
     candidate.category === "quantity" || candidate.category === "numeric-quantity") &&
    candidate.operator !== "approximate" && candidate.operator !== "range",
  );
  for (const [index, a] of comparable.entries()) {
    for (const b of comparable.slice(index + 1)) {
      if (a.relationships.length >= 8) break;
      if (b.relationships.length >= 8 || a.unit !== b.unit ||
          (a.operator ?? "exact") !== (b.operator ?? "exact") ||
          valueKey(a.normalizedValue) === valueKey(b.normalizedValue)) continue;
      const link = { relationship: "value-disagreement" as const, reason: "Different comparable values for the same unit" };
      a.relationships.push({ ...link, targetId: b.id });
      b.relationships.push({ ...link, targetId: a.id });
      disagreements++;
    }
  }

  const seen = new Set<string>();
  const missingDecisions: HybridMissingDecision[] = [];
  for (const item of semantic.missingDecisions) {
    const key = item.decision.trim().replace(/\s+/g, " ").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    missingDecisions.push({ ...item, source: "semantic" });
  }
  return { candidates, missingDecisions, duplicates: used.size, disagreements };
}
