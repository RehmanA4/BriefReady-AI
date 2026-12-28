import { z } from "zod";
import type { CharOffset } from "./offsets";

export type { CharOffset } from "./offsets";

/**
 * Deterministic candidate category. Independent from Phase 1's
 * ExtractionCategory — deterministic extractors classify by pattern,
 * not by model interpretation.
 */
export type DeterministicCategory =
  | "monetary-constraint"
  | "numeric-quantity"
  | "date-timeline"
  | "vague-terminology"
  | "negated-statement"
  | "conditional-statement";

/**
 * Constraint operator for monetary and quantity values.
 */
export type ConstraintOperator =
  | "exact"
  | "minimum"
  | "maximum"
  | "approximate"
  | "range";

/**
 * Negation or conditional context for a candidate.
 */
export type ConditionalContext =
  | "negated"
  | "conditional"
  | "none";

/**
 * Deterministic extraction method identifiers.
 */
export type ExtractionMethod =
  | "regex-monetary"
  | "regex-quantity"
  | "chrono-date"
  | "regex-vague"
  | "regex-negation"
  | "regex-conditional";

/**
 * A single deterministic extraction candidate. All offsets are calculated
 * programmatically from the immutable source text — never from model output.
 * Quotations are exact source substrings — never fabricated.
 */
export interface DeterministicCandidate {
  /** Server-generated identifier. */
  id: string;
  /** Deterministic category. */
  category: DeterministicCategory;
  /** Exact source quotation, never fabricated. */
  quotation: string;
  /** UTF-16 inclusive start offset into the source text. */
  start: CharOffset;
  /** UTF-16 exclusive end offset into the source text. */
  end: CharOffset;
  /** Normalized value where supported (e.g. 25000, "2026-01-15"). */
  normalizedValue: string | number | null;
  /** Original raw value as expressed in the source. */
  rawValue: string | null;
  /** Unit or currency where applicable (e.g. "INR", "pages", "days"). */
  unit: string | null;
  /** Constraint operator (e.g. "maximum", "exact"). */
  operator: ConstraintOperator | null;
  /** Negation or conditional context. */
  context: ConditionalContext;
  /** Deterministic extraction method identifier. */
  method: ExtractionMethod;
  /** Rule identifier within the method. */
  ruleId: string;
  /** Surrounding source context for human review. */
  contextText: string | null;
}

/**
 * Complete deterministic extraction result.
 */
export interface DeterministicExtractionResult {
  candidates: DeterministicCandidate[];
  metadata: {
    method: string;
    ruleCount: number;
    inputSize: number;
    candidateCount: number;
    processedAt: string;
    truncated: boolean;
  };
}

/**
 * Zod schema for a deterministic candidate. Used for runtime validation
 * of deterministic extractor output before reconciliation.
 */
export const DeterministicCandidateSchema = z.object({
  id: z.string().uuid(),
  category: z.enum([
    "monetary-constraint",
    "numeric-quantity",
    "date-timeline",
    "vague-terminology",
    "negated-statement",
    "conditional-statement",
  ]),
  quotation: z.string().min(1).max(50_000),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  normalizedValue: z.union([z.string(), z.number(), z.null()]).nullable(),
  rawValue: z.union([z.string(), z.null()]).nullable(),
  unit: z.string().nullable(),
  operator: z.enum(["exact", "minimum", "maximum", "approximate", "range"]).nullable(),
  context: z.enum(["negated", "conditional", "none"]),
  method: z.enum([
    "regex-monetary",
    "regex-quantity",
    "chrono-date",
    "regex-vague",
    "regex-negation",
    "regex-conditional",
  ]),
  ruleId: z.string().min(1).max(100),
  contextText: z.string().nullable(),
}).refine((candidate) => candidate.start <= candidate.end, {
  message: "start must be <= end",
  path: ["end"],
});

/**
 * Zod schema for the complete deterministic extraction result.
 */
export const DeterministicExtractionResultSchema = z.object({
  candidates: z.array(DeterministicCandidateSchema),
  metadata: z.object({
    method: z.string(),
    ruleCount: z.number().int().nonnegative(),
    inputSize: z.number().int().nonnegative(),
    candidateCount: z.number().int().nonnegative(),
    processedAt: z.string().datetime(),
    truncated: z.boolean(),
  }),
});

export type DeterministicCandidateInput = z.infer<typeof DeterministicCandidateSchema>;
export type DeterministicExtractionResultInput = z.infer<typeof DeterministicExtractionResultSchema>;

export interface DeterministicValidationOptions {
  /** Immutable source text — offsets are checked against this. */
  sourceText: string;
  /** Maximum allowed candidate count. */
  maxCandidates?: number;
}

/**
 * Validates deterministic candidate offsets and quotations against the
 * immutable source text. Throws on any mismatch — never silently repairs.
 */
export function validateDeterministicCandidates(
  candidates: DeterministicCandidate[],
  options: DeterministicValidationOptions,
): DeterministicCandidate[] {
  const { sourceText, maxCandidates } = options;
  const validated: DeterministicCandidate[] = [];

  for (const candidate of candidates) {
    if (maxCandidates !== undefined && validated.length >= maxCandidates) break;

    const { start, end, quotation } = candidate;

    // Offsets must be within source bounds
    if (!Number.isInteger(start) || start < 0 || start > sourceText.length) {
      throw new Error(`Deterministic candidate start offset ${start} is outside source bounds`);
    }
    if (!Number.isInteger(end) || end < 0 || end > sourceText.length) {
      throw new Error(`Deterministic candidate end offset ${end} is outside source bounds`);
    }
    if (start > end) {
      throw new Error(`Deterministic candidate start ${start} exceeds end ${end}`);
    }

    // Quotation must match source text exactly at the calculated span
    const actualQuotation = sourceText.slice(start, end);
    if (actualQuotation !== quotation) {
      throw new Error(
        `Deterministic quotation mismatch at [${start},${end}]: ` +
        `expected "${actualQuotation}", got "${quotation}"`,
      );
    }

    validated.push(candidate);
  }

  return validated;
}
