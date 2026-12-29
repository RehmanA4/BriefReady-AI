import { z } from "@/lib/zod";
import type { ConflictStatus, EvidenceStrength, RequirementClassification, ReviewStatus } from "./types";
import { QuestionnaireResultSchema } from "./clarification";

export type { EvidenceStrength, RequirementClassification } from "./types";

const classification = z.enum(["confirmed", "unclear", "missing"]) satisfies z.ZodType<RequirementClassification>;
const evidenceStrength = z.enum(["weak", "moderate", "strong"]) satisfies z.ZodType<EvidenceStrength>;
const conflictStatus = z.enum(["open", "resolved", "dismissed"]).nullable() satisfies z.ZodType<ConflictStatus | null>;
const reviewStatus = z.enum(["pending", "in_review", "resolved", "deferred"]) satisfies z.ZodType<ReviewStatus>;

const reviewFields = { evidenceStrength, conflictStatus, reviewStatus };

export const ClassifiedRequirementSchema = z.object({
  id: z.string().uuid(),
  category: z.string().min(1).max(100),
  description: z.string().min(1).max(2_000),
  quotation: z.string().min(1).nullable(),
  start: z.number().int().nonnegative().nullable(),
  end: z.number().int().nonnegative().nullable(),
  classification: classification.exclude(["missing"]),
  ...reviewFields,
  context: z.enum(["negated", "conditional", "none"]),
  reason: z.string().min(1).max(500),
  provenance: z.enum(["semantic-only", "deterministic-only", "both"]),
  relatedIds: z.array(z.string()),
  normalizedValue: z.union([z.string(), z.number()]).nullable(),
  operator: z.string().nullable(),
  rawValue: z.string().nullable(),
  unit: z.string().nullable(),
  unverifiedInterpretation: z.string().nullable(),
}).refine(({ quotation, start, end, classification, conflictStatus }) => {
  if (classification === "confirmed" && (quotation === null || conflictStatus === "open")) return false;
  if (quotation === null) return start === null && end === null;
  return start !== null && end !== null && end - start === quotation.length;
}, "Invalid classification evidence or unresolved conflict");

const MissingDecisionSchema = z.object({
  id: z.uuid().optional(),
  decision: z.string().trim().min(1).max(1_000),
  whyRequired: z.string().trim().min(1).max(1_000),
  suggestedQuestion: z.string().nullable(),
  source: z.literal("semantic"),
  classification: z.literal("missing"),
  quotation: z.null(),
  start: z.null(),
  end: z.null(),
  ...reviewFields,
});

export const ClassificationResultSchema = z.object({
  requirements: z.array(ClassifiedRequirementSchema),
  missingDecisions: z.array(MissingDecisionSchema),
  questionnaire: QuestionnaireResultSchema,
  metadata: z.object({
    sourceMode: z.enum(["hybrid", "degraded-deterministic-only", "semantic"]),
    totalCandidates: z.number().int().nonnegative(),
    confirmedCount: z.number().int().nonnegative(),
    unclearCount: z.number().int().nonnegative(),
    missingCount: z.number().int().nonnegative(),
    processedAt: z.iso.datetime(),
    degradedMode: z.boolean(),
    warnings: z.array(z.string()),
    upstream: z.object({
      status: z.number().int().min(100).max(599),
      returnedModel: z.string().optional(),
    }).optional(),
    semanticFailure: z.object({ code: z.string(), upstreamStatus: z.number().int().optional() }).optional(),
  }),
});

export type ClassifiedRequirement = z.infer<typeof ClassifiedRequirementSchema>;
export type ClassificationResult = z.infer<typeof ClassificationResultSchema>;
export const AnalysisResponseSchema = ClassificationResultSchema.extend({
  metadata: ClassificationResultSchema.shape.metadata.omit({ sourceMode: true }).extend({
    mode: ClassificationResultSchema.shape.metadata.shape.sourceMode,
  }),
});
export type ClassifiedRequirementInput = z.input<typeof ClassifiedRequirementSchema>;
export type ClassificationResultInput = z.input<typeof ClassificationResultSchema>;
export type MissingDecisionInput = z.input<typeof MissingDecisionSchema>;
