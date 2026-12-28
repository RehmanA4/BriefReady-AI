import { z } from "zod";
import type {
  CharOffset,
  SourceLocation,
} from "./offsets";
import type {
  Project,
  SourceDocument,
  Requirement,
  EvidenceSpan,
  Conflict,
  Clarification,
  ReadinessReport,
  BriefVersion,
  AuditEvent,
} from "./types";

/**
 * Reusable Zod primitives.
 */

const ISODateString = z.iso.datetime({ offset: true });

const charOffsetSchema: z.ZodType<CharOffset> = z
  .number()
  .int()
  .nonnegative();

const sourceLocationSchema: z.ZodType<SourceLocation> = z
  .object({
    start: charOffsetSchema,
    end: charOffsetSchema,
  })
  .refine((span) => span.start <= span.end, {
    message: "start must be <= end",
  });

/**
 * Project schema.
 */

export const ProjectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200),
  description: z.string().nullable(),
  createdAt: ISODateString,
  updatedAt: ISODateString,
  ownerId: z.string().nullable(),
}) satisfies z.ZodType<Project>;
export type ProjectInput = z.infer<typeof ProjectSchema>;

/**
 * SourceDocument schema.
 */

export const SourceDocumentSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  title: z.string().min(1).max(300),
  content: z.string().min(1),
  contentType: z.enum(["text/plain", "text/markdown"]),
  createdAt: ISODateString,
  updatedAt: ISODateString,
}) satisfies z.ZodType<SourceDocument>;
export type SourceDocumentInput = z.infer<typeof SourceDocumentSchema>;

/**
 * Requirement schema.
 */

const sourceQuotationFields = {
  quotation: z.string().refine((quote) => quote.trim().length > 0, "quotation must contain text"),
  span: sourceLocationSchema,
};

function quotationMatchesSpan({ quotation, span }: { quotation: string; span: SourceLocation }) {
  return quotation.length === span.end - span.start;
}

const quotationLengthError = {
  path: ["span"],
  message: "span length must match the quotation length in UTF-16 code units",
};

const reviewStatusSchema = z.enum(["pending", "in_review", "resolved", "deferred"]);

const requirementFields = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  sourceDocumentId: z.string().uuid(),
  reviewStatus: reviewStatusSchema.default("pending"),
  description: z.string().nullable(),
  priority: z.enum(["low", "medium", "high"]).nullable(),
  createdAt: ISODateString,
  updatedAt: ISODateString,
});

export const RequirementSchema = z.union([
  requirementFields.extend({
    classification: z.enum(["confirmed", "unclear", "missing"]),
    ...sourceQuotationFields,
  }).refine(quotationMatchesSpan, quotationLengthError),
  requirementFields.extend({
    classification: z.literal("missing"),
    quotation: z.null(),
    span: z.null(),
  }),
]) satisfies z.ZodType<Requirement>;
export type RequirementInput = z.infer<typeof RequirementSchema>;

/**
 * EvidenceSpan schema.
 */

export const EvidenceSpanSchema = z.object({
  id: z.string().uuid(),
  requirementId: z.string().uuid(),
  sourceDocumentId: z.string().uuid(),
  ...sourceQuotationFields,
  strength: z.enum(["weak", "moderate", "strong"]),
  createdAt: ISODateString,
}).refine(quotationMatchesSpan, quotationLengthError) satisfies z.ZodType<EvidenceSpan>;
export type EvidenceSpanInput = z.infer<typeof EvidenceSpanSchema>;

/**
 * Conflict schema.
 */

export const ConflictSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  requirementIds: z.array(z.string().uuid()).nonempty(),
  evidenceIds: z.array(z.string().uuid()),
  title: z.string().min(1).max(200),
  description: z.string().min(1),
  severity: z.enum(["low", "medium", "high"]),
  status: z.enum(["open", "resolved", "dismissed"]),
  resolvedAt: ISODateString.nullable(),
  resolutionNote: z.string().nullable(),
  createdAt: ISODateString,
}) satisfies z.ZodType<Conflict>;
export type ConflictInput = z.infer<typeof ConflictSchema>;

/**
 * Clarification schema.
 */

export const ClarificationSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  requirementId: z.string().uuid().nullable(),
  question: z.string().min(1).max(1000),
  priority: z.enum(["low", "medium", "high", "critical"]),
  status: reviewStatusSchema,
  answer: z.string().nullable(),
  answeredAt: ISODateString.nullable(),
  answeredBy: z.string().nullable(),
  createdAt: ISODateString,
}) satisfies z.ZodType<Clarification>;
export type ClarificationInput = z.infer<typeof ClarificationSchema>;

/**
 * ReadinessReport schema.
 */

export const ReadinessReportSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  totalRequirements: z.number().int().nonnegative(),
  confirmedRequirements: z.number().int().nonnegative(),
  unclearRequirements: z.number().int().nonnegative(),
  missingDecisions: z.number().int().nonnegative(),
  openConflicts: z.number().int().nonnegative(),
  pendingClarifications: z.number().int().nonnegative(),
  readinessScore: z.number().min(0).max(100),
  generatedAt: ISODateString,
}) satisfies z.ZodType<ReadinessReport>;
export type ReadinessReportInput = z.infer<typeof ReadinessReportSchema>;

/**
 * BriefVersion schema.
 */

export const BriefVersionSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  version: z.number().int().positive(),
  title: z.string().min(1).max(300),
  content: z.string(),
  status: z.enum(["draft", "submitted", "approved", "archived"]),
  createdAt: ISODateString,
  updatedAt: ISODateString,
}) satisfies z.ZodType<BriefVersion>;
export type BriefVersionInput = z.infer<typeof BriefVersionSchema>;

/**
 * AuditEvent schema.
 */

export const AuditEventSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  action: z.string().min(1).max(200),
  payload: z.unknown(),
  createdAt: ISODateString,
  actorId: z.string().nullable(),
}) satisfies z.ZodType<AuditEvent>;
export type AuditEventInput = z.infer<typeof AuditEventSchema>;

/**
 * Type aliases matching domain interfaces.
 */

export type ProjectType = Project;
export type SourceDocumentType = SourceDocument;
export type RequirementType = Requirement;
export type EvidenceSpanType = EvidenceSpan;
export type ConflictType = Conflict;
export type ClarificationType = Clarification;
export type ReadinessReportType = ReadinessReport;
export type BriefVersionType = BriefVersion;
export type AuditEventType = AuditEvent;
