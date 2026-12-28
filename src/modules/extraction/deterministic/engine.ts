import "server-only";

import {
  DeterministicExtractionResult,
  DeterministicCandidate,
  DeterministicExtractionResultSchema,
  validateDeterministicCandidates,
  type DeterministicValidationOptions,
} from "@/domains/deterministic";
import { extractMonetaryConstraints } from "./monetary";
import { extractNumericQuantities } from "./quantities";
import { extractDatesAndTimelines } from "./dates";
import { extractVagueTerminology } from "./vague";
import { extractNegationAndCondition } from "./negation";

/**
 * Deterministic extraction engine. Runs all independent extractors
 * concurrently where practical, combines their candidates, validates
 * offsets against the immutable source text, and returns a validated
 * deterministic extraction result.
 *
 * Never generates synthetic source quotations. Never modifies source
 * text before calculating authoritative offsets.
 */
export class DeterministicExtractionEngine {
  private readonly extractors: Array<{
    name: string;
    extract: (sourceText: string) => DeterministicCandidate[];
  }>;

  constructor() {
    this.extractors = [
      { name: "monetary", extract: extractMonetaryConstraints },
      { name: "quantities", extract: extractNumericQuantities },
      { name: "dates", extract: (text) => extractDatesAndTimelines(text) },
      { name: "vague", extract: extractVagueTerminology },
      { name: "negation-condition", extract: extractNegationAndCondition },
    ];
  }

  /**
   * Runs all deterministic extractors against the source text and
   * returns a validated result with programmatically calculated offsets.
   */
  async extract(
    sourceText: string,
    options: DeterministicValidationOptions = { sourceText },
  ): Promise<DeterministicExtractionResult> {
    const maxCandidates = Math.min(options.maxCandidates ?? 250, 250);
    const allCandidates = this.extractors.flatMap(({ extract }) => extract(sourceText))
      .sort((a, b) => a.start - b.start || b.end - a.end);
    const validated = validateDeterministicCandidates(allCandidates, { sourceText, maxCandidates });

    const result: DeterministicExtractionResult = {
      candidates: validated,
      metadata: {
        method: "deterministic",
        ruleCount: this.extractors.length,
        inputSize: sourceText.length,
        candidateCount: validated.length,
        processedAt: new Date().toISOString(),
        truncated: allCandidates.length > validated.length,
      },
    };

    // Validate against Zod schema as defense in depth
    const schemaResult = DeterministicExtractionResultSchema.safeParse(result);
    if (!schemaResult.success) {
      throw new Error(
        `Deterministic extraction result failed validation: ${schemaResult.error.issues.map((i) => i.message).join(", ")}`,
      );
    }

    return schemaResult.data;
  }
}
