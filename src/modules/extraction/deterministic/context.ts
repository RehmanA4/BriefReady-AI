import type { ConditionalContext } from "@/domains/deterministic";

const clauseBoundary = /[!?;\r\n]|\.(?!\d)|,\s+(?=(?:the\s+)?(?:maximum|minimum|budget|we\b))|\b(?:whereas|instead)\b|\b(?:but|however)\b(?!\s+(?:only\s+)?(?:if|unless)\b)/gi;
const negation = /\b(?:do not|must not|not required|exclude|without|never|cannot|can['’]t|don['’]t|prohibited|forbidden|no\s+(?!later than)|not\s+(?!only\b|more than\b|less than\b|later than\b))/i;
const condition = /\b(?:if|unless|depending on|optional|provided that|subject to|in case|(?:after|pending)\s+(?:approval|consent|verification|confirmation))\b/i;

/** A bounded clause around the evidence, with contrast and sentence boundaries respected. */
export function sourceClause(source: string, start: number, end: number): string {
  const after = source.slice(end, end + 100).split(clauseBoundary)[0];
  return precedingClause(source, start) + source.slice(start, end) + after;
}

export function precedingClause(source: string, start: number): string {
  return source.slice(Math.max(0, start - 100), start).split(clauseBoundary).at(-1) ?? "";
}

export function detectSourceContext(source: string, start: number, end: number): ConditionalContext {
  const clause = sourceClause(source, start, end);
  if (negation.test(clause)) return "negated";
  return condition.test(clause) ? "conditional" : "none";
}

export function contextualClauses(source: string, start: number, end: number, context: "negated" | "conditional") {
  return sourceClause(source, start, end).split(clauseBoundary)
    .map((clause) => clause.trim())
    .filter((clause) => detectSourceContext(clause, 0, clause.length) === context);
}
