import type {
  CharOffset,
  DeterministicCandidate,
  DeterministicCategory,
  ConditionalContext,
  ExtractionMethod,
} from "@/domains/deterministic";
import { randomUUID } from "node:crypto";
import { detectSourceContext } from "./context";

/**
 * Vague terminology patterns with their canonical forms. Each entry maps
 * a regex pattern to the exact phrase it matches. The patterns are
 * context-sensitive — they flag potential ambiguity but do not assume
 * every occurrence is necessarily ambiguous.
 */
const VAGUE_TERMS: Array<{
  pattern: RegExp;
  canonical: string;
  description: string;
}> = [
  { pattern: /\bmodern\b/gi, canonical: "modern", description: "Unspecified design or technology era" },
  { pattern: /\bsimple\b/gi, canonical: "simple", description: "Unspecified simplicity criteria" },
  { pattern: /\buser.?friendly\b/gi, canonical: "user-friendly", description: "Unspecified usability criteria" },
  { pattern: /\bfast\b/gi, canonical: "fast", description: "Unspecified performance threshold" },
  { pattern: /\bscalable\b/gi, canonical: "scalable", description: "Unspecified scale target" },
  { pattern: /\bsecure\b/gi, canonical: "secure", description: "Unspecified security standard" },
  { pattern: /\bprofessional\b/gi, canonical: "professional", description: "Unspecified quality level" },
  { pattern: /\bresponsive\b/gi, canonical: "responsive", description: "Unspecified device/browser support" },
  { pattern: /\bASAP\b/gi, canonical: "ASAP", description: "Unspecified delivery timeline" },
  { pattern: /\bsoon\b/gi, canonical: "soon", description: "Unspecified delivery timeline" },
  { pattern: /\baffordable\b/gi, canonical: "affordable", description: "Unspecified budget constraint" },
  { pattern: /\bhigh.?quality\b/gi, canonical: "high quality", description: "Unspecified quality metric" },
  { pattern: /\burgently\b/gi, canonical: "urgently", description: "Unspecified delivery timeline" },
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
 * Detects vague terminology in source text. Each match is preserved with
 * its exact source text and surrounding context. The detector flags
 * potential ambiguity — it does not assume every occurrence is
 * necessarily ambiguous; human review determines significance.
 */
export function extractVagueTerminology(sourceText: string): DeterministicCandidate[] {
  const candidates: DeterministicCandidate[] = [];

  for (const term of VAGUE_TERMS) {
    for (const match of sourceText.matchAll(term.pattern)) {
      const [full] = match;
      const start = match.index;
      const end = start + full.length;

      const context = detectSourceContext(sourceText, start, end);

      candidates.push(buildCandidate(
        sourceText, start, end, "vague-terminology",
        null, full, null,
        context,
        "regex-vague", term.canonical,
      ));
    }
  }

  return candidates;
}
