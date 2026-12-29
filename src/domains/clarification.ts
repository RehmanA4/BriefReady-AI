import { z } from "@/lib/zod";

export type QuestionPriority = "blocker" | "high" | "medium" | "low";

export type QuestionCategory =
  | "scope"
  | "deadline"
  | "budget"
  | "ownership"
  | "technical"
  | "acceptance"
  | "feature";

export type QuestionSource = "missing-decision" | "unclear-requirement" | "conflict-hint";

export interface ClarificationQuestion {
  /** Server-generated identifier. */
  id: string;
  /** Question category. */
  category: QuestionCategory;
  /** Plain-text clarification question, copy-ready. */
  question: string;
  /** Priority: blocker, high, medium, low. */
  priority: QuestionPriority;
  /** Concise reason why this question matters. */
  reason: string;
  /** Origin of the question. */
  source: QuestionSource;
  /** Related requirement, missing-decision, or conflict IDs. */
  relatedIds: string[];
  /** Exact source quotation supporting the question, or null. */
  quotation: string | null;
  /** UTF-16 inclusive start offset, or null. */
  start: number | null;
  /** UTF-16 exclusive end offset, or null. */
  end: number | null;
}

export interface QuestionnaireResult {
  questions: ClarificationQuestion[];
  /** Copy-ready plain-text questionnaire. */
  plainText: string;
  metadata: {
    totalQuestions: number;
    blockerCount: number;
    highCount: number;
    mediumCount: number;
    lowCount: number;
    degradedMode: boolean;
  };
}

const priorityOrder: Record<QuestionPriority, number> = {
  blocker: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export const ClarificationQuestionSchema = z.object({
  id: z.string().uuid(),
  category: z.enum([
    "scope", "deadline", "budget", "ownership", "technical", "acceptance", "feature",
  ]),
  question: z.string().trim().min(1).max(1_000),
  priority: z.enum(["blocker", "high", "medium", "low"]),
  reason: z.string().trim().min(1).max(500),
  source: z.enum(["missing-decision", "unclear-requirement", "conflict-hint"]),
  relatedIds: z.array(z.string()),
  quotation: z.string().nullable(),
  start: z.number().int().nonnegative().nullable(),
  end: z.number().int().nonnegative().nullable(),
}).refine(({ quotation, start, end }) => quotation === null
  ? start === null && end === null
  : start !== null && end !== null && end > start && end - start === quotation.length,
"Quotation and UTF-16 offsets must describe the same span");

export const QuestionnaireResultSchema = z.object({
  questions: z.array(ClarificationQuestionSchema),
  plainText: z.string(),
  metadata: z.object({
    totalQuestions: z.number().int().nonnegative(),
    blockerCount: z.number().int().nonnegative(),
    highCount: z.number().int().nonnegative(),
    mediumCount: z.number().int().nonnegative(),
    lowCount: z.number().int().nonnegative(),
    degradedMode: z.boolean(),
  }),
});

export type ClarificationQuestionInput = z.input<typeof ClarificationQuestionSchema>;
export type QuestionnaireResultInput = z.input<typeof QuestionnaireResultSchema>;

export { priorityOrder };
