import { describe, expect, it } from "vitest";
import { AnalysisResponseSchema } from "@/domains/classification";
import { createWorkspaceAnalysis, parseWorkspaceRecord, prepareWorkspaceRecord } from "@/lib/workspace-record";
import { requirement, responseFor } from "../../tests/e2e/fixtures/analysis";

const source = "🚀 Build a customer portal.";
const deliverable = requirement(source, "customer portal", "deliverable");
const { metadata: { mode, ...metadata }, ...payload } = AnalysisResponseSchema.parse(responseFor([deliverable]));
const result = { ...payload, metadata: { ...metadata, sourceMode: mode } };

function snapshot() {
  return createWorkspaceAnalysis(source, result);
}

function record() {
  return prepareWorkspaceRecord({
    sourceText: source,
    analysis: { ...snapshot(), editedBrief: "Reviewed project brief", checkedIds: [deliverable.id] },
  }, crypto.randomUUID()).record!;
}

describe("saved workspace validation", () => {
  it("restores the generated and edited brief, checklist, questionnaire and exact UTF-16 evidence", () => {
    const saved = record();
    expect(parseWorkspaceRecord(saved)).toEqual(saved);
    expect(saved.content.analysis).toMatchObject({
      generatedBrief: expect.stringContaining("customer portal"),
      editedBrief: "Reviewed project brief",
      checkedIds: [deliverable.id],
      result: { requirements: [{ start: 11, end: 26, quotation: "customer portal" }], questionnaire: result.questionnaire },
    });
  });

  it("rejects incompatible versions, malformed records and a snapshot from another source", () => {
    const saved = record();
    expect(parseWorkspaceRecord({ ...saved, version: 2 })).toBeNull();
    expect(parseWorkspaceRecord({ ...saved, savedAt: 0 })).toBeNull();
    expect(parseWorkspaceRecord({ ...saved, content: { ...saved.content, sourceText: source + " Different request." } })).toBeNull();
  });

  it("rejects modified source anchors, generated drafts and foreign checklist IDs", () => {
    const saved = record();
    const analysis = saved.content.analysis!;
    const withAnalysis = (replacement: typeof analysis) => ({ ...saved, content: { ...saved.content, analysis: replacement } });
    expect(parseWorkspaceRecord(withAnalysis({ ...analysis, generatedBrief: "Different draft" }))).toBeNull();
    expect(parseWorkspaceRecord(withAnalysis({ ...analysis, checkedIds: [crypto.randomUUID()] }))).toBeNull();
    expect(parseWorkspaceRecord(withAnalysis({
      ...analysis, result: { ...analysis.result, requirements: [{ ...deliverable, start: 10, end: 25 }] },
    }))).toBeNull();
    const strayQuestion = {
      id: crypto.randomUUID(), category: "scope", priority: "high", question: "What is the scope?",
      reason: "Scope needs clarification.", source: "missing-decision", relatedIds: [],
      quotation: "hello", start: 0, end: 5,
    } as const;
    expect(parseWorkspaceRecord(withAnalysis({
      ...analysis, result: { ...analysis.result, questionnaire: {
        ...analysis.result.questionnaire, questions: [{ ...strayQuestion, relatedIds: [] }],
      } },
    }))).toBeNull();
  });

  it("allows a source-only draft and strips unknown provider and configuration fields", () => {
    expect(prepareWorkspaceRecord({ sourceText: "Unanalyzed request", analysis: null }, crypto.randomUUID()).record).toBeDefined();
    const live = { ...result, authorization: "Bearer synthetic-do-not-store", raw: "raw-provider-body" };
    live.metadata = { ...live.metadata, ...{ warnings: ["raw diagnostic"], upstream: { status: 200, returnedModel: "test" } } };
    const saved = prepareWorkspaceRecord({ sourceText: source, analysis: createWorkspaceAnalysis(source, live) }, crypto.randomUUID());
    expect(saved.record).toBeDefined();
    expect(JSON.stringify(saved.record)).not.toMatch(/authorization|raw-provider-body|raw diagnostic|upstream|returnedModel/);
  });

  it("refuses recognizable credentials in either the source or the edited brief", () => {
    const session = crypto.randomUUID();
    for (const sourceText of ["Authorization: Bearer synthetic-value", "-----BEGIN PRIVATE KEY-----", `AIza${"x".repeat(35)}`]) {
      expect(prepareWorkspaceRecord({ sourceText, analysis: null }, session))
        .toMatchObject({ error: expect.stringContaining("credential") });
    }
    expect(prepareWorkspaceRecord({ sourceText: source, analysis: { ...snapshot(), editedBrief: "API key: synthetic-value" } }, session))
      .toMatchObject({ error: expect.stringContaining("credential") });
  });
});
