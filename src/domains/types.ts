import type { SourceLocation } from "./offsets";

/**
 * Independent classifications (not coupled to each other).
 */

/** How a requirement is classified by extraction. */
export type RequirementClassification =
  | "confirmed"
  | "unclear"
  | "missing";

/** Strength of evidence supporting a requirement. */
export type EvidenceStrength = "weak" | "moderate" | "strong";

/** Status of a conflict between requirements/evidence. */
export type ConflictStatus = "open" | "resolved" | "dismissed";

/** Status of human review, independent of extraction classification. */
export type ReviewStatus = "pending" | "in_review" | "resolved" | "deferred";

/** Severity of a conflict. */
export type ConflictSeverity = "low" | "medium" | "high";

/** Priority of a clarification question. */
export type ClarificationPriority = "low" | "medium" | "high" | "critical";

/** Version status. */
export type BriefVersionStatus = "draft" | "submitted" | "approved" | "archived";

/**
 * Domain entities.
 */

export interface Project {
  id: string;
  name: string;
  description: string | null;
  createdAt: string; // ISO-8601
  updatedAt: string; // ISO-8601
  ownerId: string | null;
}

export interface SourceDocument {
  id: string;
  projectId: string;
  title: string;
  content: string; // raw pasted client request
  contentType: "text/plain" | "text/markdown";
  createdAt: string;
  updatedAt: string;
}

interface RequirementFields {
  id: string;
  projectId: string;
  sourceDocumentId: string;
  reviewStatus: ReviewStatus;
  description: string | null;
  priority: "low" | "medium" | "high" | null;
  createdAt: string;
  updatedAt: string;
}

type SourceQuotation = {
  /** Exact quotation from SourceDocument.content. */
  quotation: string;
  span: SourceLocation;
};

export type Requirement = RequirementFields & (
  | ({ classification: RequirementClassification } & SourceQuotation)
  | { classification: "missing"; quotation: null; span: null }
);

export interface EvidenceSpan {
  id: string;
  requirementId: string;
  sourceDocumentId: string;
  quotation: string;
  span: SourceLocation;
  strength: EvidenceStrength;
  createdAt: string;
}

export interface Conflict {
  id: string;
  projectId: string;
  requirementIds: string[];
  evidenceIds: string[];
  title: string;
  description: string;
  severity: ConflictSeverity;
  status: ConflictStatus;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
}

export interface Clarification {
  id: string;
  projectId: string;
  requirementId: string | null;
  question: string;
  priority: ClarificationPriority;
  status: ReviewStatus;
  answer: string | null;
  answeredAt: string | null;
  answeredBy: string | null;
  createdAt: string;
}

export interface ReadinessReport {
  id: string;
  projectId: string;
  totalRequirements: number;
  confirmedRequirements: number;
  unclearRequirements: number;
  missingDecisions: number;
  openConflicts: number;
  pendingClarifications: number;
  readinessScore: number; // 0-100
  generatedAt: string;
}

export interface BriefVersion {
  id: string;
  projectId: string;
  version: number;
  title: string;
  content: string;
  status: BriefVersionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  projectId: string;
  action: string;
  payload: unknown;
  createdAt: string;
  actorId: string | null;
}
