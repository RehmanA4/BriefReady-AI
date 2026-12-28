import { describe, expect, it } from "vitest";
import {
  isValidOffset,
  isValidSpan,
  matchesSourceQuotation,
  spanText,
} from "@/domains/offsets";
import { ClarificationSchema, ConflictSchema, EvidenceSpanSchema, RequirementSchema } from "@/domains/schemas";

describe("UTF-16 offset conventions", () => {
  const source = "The client requested a login page with OAuth.";

  it("accepts valid offsets", () => {
    expect(isValidOffset(0, source.length)).toBe(true);
    expect(isValidOffset(5, source.length)).toBe(true);
    expect(isValidOffset(source.length, source.length)).toBe(true);
  });

  it("rejects invalid offsets", () => {
    expect(isValidOffset(-1, source.length)).toBe(false);
    expect(isValidOffset(source.length + 1, source.length)).toBe(false);
    expect(isValidOffset(1.5, source.length)).toBe(false);
  });

  it("validates spans", () => {
    expect(isValidSpan({ start: 4, end: 10 }, source.length)).toBe(true);
    expect(isValidSpan({ start: 0, end: 0 }, source.length)).toBe(true);
    expect(isValidSpan({ start: 10, end: 4 }, source.length)).toBe(false);
  });

  it("extracts span text", () => {
    expect(spanText(source, { start: 4, end: 10 })).toBe("client");
    expect(() => spanText(source, { start: 999, end: 1000 })).toThrow();
  });

  it("checks exact quotes at UTF-16 offsets, including emoji and CRLF", () => {
    const source = "A😀\r\nCafé 😀";
    const span = { start: 1, end: 5 };
    expect(spanText(source, span)).toBe("😀\r\n");
    expect(matchesSourceQuotation(source, span, "😀\r\n")).toBe(true);
    expect(matchesSourceQuotation(source, span, "😀\n")).toBe(false);
    expect(matchesSourceQuotation(source, { start: 5, end: 5 }, "")).toBe(false);
    expect(matchesSourceQuotation(source, { start: 5, end: 9 }, "Cafe")).toBe(false);
    expect(matchesSourceQuotation(source, { start: 12, end: 13 }, "😀")).toBe(false);
  });
});

describe("Domain schema validation", () => {
  const quotation = "The client requested a login page. 😀";
  const requirement = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    projectId: "550e8400-e29b-41d4-a716-446655440001",
    sourceDocumentId: "550e8400-e29b-41d4-a716-446655440002",
    quotation,
    span: { start: 0, end: quotation.length },
    classification: "confirmed",
    description: null,
    priority: null,
    createdAt: "2026-12-28T10:00:00.000Z",
    updatedAt: "2026-12-28T10:00:00.000Z",
  };

  it("defaults independent human review to pending and preserves an explicit status", () => {
    expect(RequirementSchema.parse(requirement)).toMatchObject({
      classification: "confirmed", reviewStatus: "pending",
    });
    expect(RequirementSchema.parse({ ...requirement, classification: "unclear", reviewStatus: "resolved" }))
      .toMatchObject({ classification: "unclear", reviewStatus: "resolved" });
  });

  it("accepts a missing decision with or without a contextual quotation", () => {
    const missing = { ...requirement, classification: "missing" };
    expect(RequirementSchema.safeParse(missing).success).toBe(true);
    expect(RequirementSchema.safeParse({ ...missing, quotation: null, span: null }).success).toBe(true);
    expect(RequirementSchema.safeParse({ ...missing, quotation: null }).success).toBe(false);
    expect(RequirementSchema.safeParse({ ...missing, span: null }).success).toBe(false);
  });

  it("rejects absent or blank quotations for confirmed requirements", () => {
    expect(RequirementSchema.safeParse({ ...requirement, quotation: null, span: null }).success).toBe(false);
    expect(RequirementSchema.safeParse({ ...requirement, quotation: " ", span: { start: 0, end: 1 } }).success).toBe(false);
  });

  it("rejects quotation and span length mismatches for requirements and evidence", () => {
    const span = { start: 0, end: quotation.length - 1 };
    expect(RequirementSchema.safeParse({ ...requirement, span }).success).toBe(false);
    const evidence = {
      id: "550e8400-e29b-41d4-a716-446655440003",
      requirementId: requirement.id,
      sourceDocumentId: requirement.sourceDocumentId,
      quotation,
      span: requirement.span,
      strength: "weak",
      createdAt: requirement.createdAt,
    };
    expect(EvidenceSpanSchema.parse(evidence).strength).toBe("weak");
    expect(EvidenceSpanSchema.safeParse({ ...evidence, span }).success).toBe(false);
  });

  it("validates optional resolution and answer timestamps", () => {
    const projectEntity = { id: requirement.id, projectId: requirement.projectId, createdAt: requirement.createdAt };
    const conflict = {
      ...projectEntity, requirementIds: [requirement.id], evidenceIds: [],
      title: "Page count", description: "Multiple counts", severity: "high", status: "resolved",
      resolutionNote: null, resolvedAt: "2026-12-28T15:30:00+05:30",
    };
    const clarification = {
      ...projectEntity, requirementId: requirement.id, question: "How many pages?",
      priority: "high", status: "pending", answer: null, answeredBy: null, answeredAt: null,
    };
    expect(ConflictSchema.parse(conflict).status).toBe("resolved");
    expect(ConflictSchema.safeParse({ ...conflict, resolvedAt: "yesterday" }).success).toBe(false);
    expect(ClarificationSchema.parse(clarification).status).toBe("pending");
    expect(ClarificationSchema.safeParse({ ...clarification, answeredAt: "tomorrow" }).success).toBe(false);
  });
});
