import { z } from "@/lib/zod";
import { ClassificationResultSchema, type ClassificationResult } from "@/domains/classification";
import { matchesSourceQuotation } from "@/domains/offsets";
import { formatBriefAsText, generateBrief } from "@/modules/generation/brief";

export const workspaceId = "current";

const savedResultSchema = ClassificationResultSchema.extend({
  metadata: ClassificationResultSchema.shape.metadata.omit({
    upstream: true,
    semanticFailure: true,
    warnings: true,
  }),
});

const snapshotSchema = z.object({
  source: z.string(),
  result: savedResultSchema,
  generatedBrief: z.string(),
  editedBrief: z.string().nullable(),
  checkedIds: z.array(z.uuid()),
});

const workspaceContentSchema = z.object({
  sourceText: z.string(),
  analysis: snapshotSchema.nullable(),
}).refine(({ sourceText, analysis }) => {
  if (!analysis) return true;
  if (analysis.source !== sourceText || !sourceText.trim()) return false;
  const { result } = analysis;
  return [...result.requirements, ...result.questionnaire.questions].every(({ quotation, start, end }) =>
    quotation === null
      ? start === null && end === null
      : start !== null && end !== null && matchesSourceQuotation(sourceText, { start, end }, quotation));
}, "Saved evidence does not match the source").refine(({ analysis }) => {
  if (!analysis) return true;
  const brief = generateBrief(analysis.result, analysis.source);
  const deliverables = new Set(brief.deliverables.map(({ id }) => id));
  return analysis.generatedBrief === (brief.hasContent ? formatBriefAsText(brief) : "") &&
    analysis.checkedIds.every((id) => deliverables.has(id)) &&
    new Set(analysis.checkedIds).size === analysis.checkedIds.length;
}, "Saved brief or checklist does not match the analysis");

const workspaceRecordSchema = z.object({
  id: z.literal(workspaceId),
  version: z.literal(1),
  sessionId: z.uuid(),
  savedAt: z.iso.datetime(),
  content: workspaceContentSchema,
});

export type WorkspaceAnalysis = z.infer<typeof snapshotSchema>;
export type WorkspaceContent = z.infer<typeof workspaceContentSchema>;
export type WorkspaceRecord = z.infer<typeof workspaceRecordSchema>;

export function createWorkspaceAnalysis(source: string, result: ClassificationResult): WorkspaceAnalysis {
  const brief = generateBrief(result, source);
  return {
    source, result: savedResultSchema.parse(result),
    generatedBrief: brief.hasContent ? formatBriefAsText(brief) : "",
    editedBrief: null, checkedIds: [],
  };
}

// The app never receives server credentials. Also refuse recognizable secrets pasted into workspace text.
const credential = /\b(?:authorization\s*:\s*(?:bearer|basic)\s+\S+|(?:api[ _-]?key|access[ _-]?token|client[ _-]?secret|password)\s*[:=]\s*\S+|(?:nvapi-|sk-(?:proj-)?|gsk_|ghp_|github_pat_|glpat-|xox[baprs]-)[\w-]{12,}|AIza[\w-]{35}|AKIA[A-Z0-9]{16})|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/i;

function containsCredential(value: unknown): boolean {
  if (typeof value === "string") return credential.test(value);
  if (value === null || typeof value !== "object") return false;
  return Object.values(value).some(containsCredential);
}

export function parseWorkspaceRecord(value: unknown): WorkspaceRecord | null {
  const parsed = workspaceRecordSchema.safeParse(value);
  return parsed.success && !containsCredential(parsed.data.content) ? parsed.data : null;
}

export function prepareWorkspaceRecord(content: WorkspaceContent, sessionId: string) {
  const parsed = workspaceRecordSchema.safeParse({
    id: workspaceId, version: 1, sessionId, savedAt: new Date().toISOString(), content,
  });
  if (!parsed.success) return { error: "This workspace could not be validated for local saving." } as const;
  if (containsCredential(parsed.data.content)) return { error: "Local save blocked because the workspace appears to contain a credential." } as const;
  return { record: parsed.data } as const;
}
