import { detectSourceContext, sourceClause } from "@/modules/extraction/deterministic/context";

export type Anchor = { quotation: string; start: number; end: number };

const literalRules = [
  { category: "deliverable", pattern: /\b(?:build|create|develop)\s+(?:an?\s+)?(?:(?:modern|simple|responsive|professional)\s+)*((?:e-commerce\s+|portfolio\s+)?website|web (?:app|application)|booking (?:app|application)|customer portal)\b/gi },
  { category: "functional-feature", pattern: /\b(?:with|and|include|support|add|enable)\s+(online payments)\b/gi },
  { category: "stakeholder-responsibility", pattern: /\b((?:we|(?:the )?client) will provide (?:the )?(?:logo|images))\b/gi },
];

export function literalFacts(source: string) {
  return literalRules.flatMap(({ category, pattern }) => Array.from(source.matchAll(pattern), (match) => {
    const [full, quotation] = match;
    const start = match.index + full.lastIndexOf(quotation);
    return { category, quotation, start, end: start + quotation.length };
  })).filter((fact) => isAsserted(source, fact));
}

export function sourceContext(source: string, anchor: Anchor) {
  const clause = sourceClause(source, anchor.start, anchor.end);
  const context = detectSourceContext(source, anchor.start, anchor.end);
  if (/\b(?:never|cannot|can't|don't|prohibited|forbidden)\b/i.test(clause)) return "negated";
  if (/\b(?:provided that|subject to|in case)\b/i.test(clause) && context === "none") return "conditional";
  return context;
}

export function isAsserted(source: string, anchor: Anchor) {
  const clause = sourceClause(source, anchor.start, anchor.end);
  const after = source.slice(anchor.end, anchor.end + 100);
  return sourceContext(source, anchor) === "none" &&
    !/\b(?:consider|might|may|perhaps|could|example|avoid|instead of|rather than)\b/i.test(clause) &&
    !/^[^.!;\r\n]*\?/.test(after);
}
