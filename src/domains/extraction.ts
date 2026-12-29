import { z } from "@/lib/zod";

export const MAX_SOURCE_BYTES = 50_000;
export const MAX_EXTRACTION_ITEMS = 100;

export const ExtractionRequestSchema = z.object({
  sourceText: z.string().max(MAX_SOURCE_BYTES).refine((text) => text.trim().length > 0),
});

export const ExtractionCategorySchema = z.enum([
  "deliverable",
  "functional-feature",
  "technical-constraint",
  "budget",
  "timeline",
  "quantity",
  "stakeholder-responsibility",
  "acceptance-criteria",
  "other",
]);

export const CandidateExplicitnessSchema = z.enum(["explicit", "ambiguous", "implicit"]);

const optionalText = z.string().max(2_000).nullable().default(null);

// Model output stays separate from the persisted Requirement and EvidenceSpan contracts.
export const ExtractionCandidateSchema = z.object({
  category: ExtractionCategorySchema,
  description: z.string().trim().min(1).max(2_000),
  quotation: z.string().max(MAX_SOURCE_BYTES).nullable().default(null),
  proposedInterpretation: optionalText,
  explicitness: CandidateExplicitnessSchema,
  structuredValue: z.union([
    z.string().max(2_000), z.number(), z.boolean(),
    z.record(z.string().max(100), z.unknown()), z.null(),
  ]).default(null),
  ambiguityExplanation: optionalText,
  suggestedClarification: optionalText,
});

export const MissingDecisionSchema = z.object({
  decision: z.string().trim().min(1).max(1_000),
  whyRequired: z.string().trim().min(1).max(1_000),
  suggestedQuestion: optionalText,
});

export const ExtractionResponseSchema = z.object({
  candidates: z.array(ExtractionCandidateSchema).max(MAX_EXTRACTION_ITEMS),
  missingDecisions: z.array(MissingDecisionSchema).max(MAX_EXTRACTION_ITEMS),
});

export type ExtractionCandidate = z.infer<typeof ExtractionCandidateSchema>;
export type MissingDecision = z.infer<typeof MissingDecisionSchema>;
export type ExtractionResponse = z.infer<typeof ExtractionResponseSchema>;
