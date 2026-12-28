import type {
  CharOffset,
  DeterministicCandidate,
  DeterministicCategory,
  ConditionalContext,
  ExtractionMethod,
} from "@/domains/deterministic";
import { randomUUID } from "node:crypto";

/**
 * Negation patterns — conservative matches that indicate a negated
 * requirement scope. Each pattern maps to a canonical form and rule ID.
 */
const NEGATION_PATTERNS: Array<{
  pattern: RegExp;
  canonical: string;
  ruleId: string;
}> = [
  { pattern: /\bdo not\b/gi, canonical: "do not", ruleId: "negation-do-not" },
  { pattern: /\bmust not\b/gi, canonical: "must not", ruleId: "negation-must-not" },
  { pattern: /\bnot(?=\s*[$₹€£])/gi, canonical: "not", ruleId: "negation-currency" },
  { pattern: /\bnot required\b/gi, canonical: "not required", ruleId: "negation-not-required" },
  { pattern: /\bexclude\b/gi, canonical: "exclude", ruleId: "negation-exclude" },
  { pattern: /\bwithout\b/gi, canonical: "without", ruleId: "negation-without" },
  { pattern: /\bno\s+/gi, canonical: "no", ruleId: "negation-no" },
];

/**
 * Conditional patterns — conservative matches that indicate a conditional
 * requirement scope.
 */
const CONDITIONAL_PATTERNS: Array<{
  pattern: RegExp;
  canonical: string;
  ruleId: string;
}> = [
  { pattern: /\bonly if\b/gi, canonical: "only if", ruleId: "conditional-only-if" },
  { pattern: /\bif (?:the )?budget permits\b/gi, canonical: "if budget permits", ruleId: "conditional-if-budget" },
  { pattern: /(?<!only )\bif\b(?! (?:the )?budget permits)/gi, canonical: "if", ruleId: "conditional-if" },
  { pattern: /\boptional\b/gi, canonical: "optional", ruleId: "conditional-optional" },
  { pattern: /\bdepending on\b/gi, canonical: "depending on", ruleId: "conditional-depending-on" },
  { pattern: /\bunless\b/gi, canonical: "unless", ruleId: "conditional-unless" },
];

/**
 * Builds a deterministic candidate.
 */
function buildCandidate(
  sourceText: string,
  start: CharOffset,
  end: CharOffset,
  category: DeterministicCategory,
  normalizedValue: string | number | null,
  rawValue: string | null,
  unit: string | null,
  context: ConditionalContext,
  method: ExtractionMethod,
  ruleId: string,
): DeterministicCandidate {
  const quotation = sourceText.slice(start, end);
  const ctxStart = Math.max(0, start - 60);
  const ctxEnd = Math.min(sourceText.length, end + 60);
  return {
    id: randomUUID(),
    category,
    quotation,
    start,
    end,
    normalizedValue,
    rawValue,
    unit,
    operator: null,
    context,
    method,
    ruleId,
    contextText: sourceText.slice(ctxStart, ctxEnd),
  };
}

/**
 * Extracts negation and conditional context markers from source text.
 * These candidates preserve the scope of negation or conditionality so
 * that downstream reconciliation can avoid merging positive and negative
 * statements into one unconditional statement.
 *
 * Uses conservative contextual rules only — does not claim comprehensive
 * natural-language understanding from regex matching.
 */
export function extractNegationAndCondition(sourceText: string): DeterministicCandidate[] {
  const candidates: DeterministicCandidate[] = [];

  // Negation patterns
  for (const { pattern, ruleId } of NEGATION_PATTERNS) {
    for (const match of sourceText.matchAll(pattern)) {
      const [full] = match;
      const start = match.index;
      const end = start + full.length;

      candidates.push(buildCandidate(
        sourceText, start, end, "negated-statement",
        null, full, null,
        "negated",
        "regex-negation", ruleId,
      ));
    }
  }

  // Conditional patterns
  for (const { pattern, ruleId } of CONDITIONAL_PATTERNS) {
    for (const match of sourceText.matchAll(pattern)) {
      const [full] = match;
      const start = match.index;
      const end = start + full.length;

      candidates.push(buildCandidate(
        sourceText, start, end, "conditional-statement",
        null, full, null,
        "conditional",
        "regex-conditional", ruleId,
      ));
    }
  }

  return candidates;
}
