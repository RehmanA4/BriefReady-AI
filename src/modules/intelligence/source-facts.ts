import { detectSourceContext, sourceClause } from "@/modules/extraction/deterministic/context";

export type Anchor = { quotation: string; start: number; end: number };

export const vagueWording = /\b(?:modern|simple|user[- ]friendly|fast|scalable|secure|professional|responsive|affordable|amazing|high quality|ASAP|soon|urgently)\b/i;

type LiteralFact = Anchor & { category: "deliverable" | "functional-feature" | "stakeholder-responsibility"; direct?: true };

// Noun phrases may carry an explicit purpose, but stop at conjunctions and new clauses.
const nounWord = String.raw`(?!(?:and|or|but|that|which|who|with|without|then|to|for|if|unless|using|via|should|must|can|could|never|not)\b)[\p{L}\d][\p{L}\d'-]*`;
const artifactPrefix = String.raw`\b(?:build|create|develop|I need|we need)\s+(?:an?\s+)?(?:(?:(?:very|highly)\s+)?(?:modern|simple|responsive|professional|amazing|user-friendly|secure)\s+)*`;
const literalRules = [
  { category: "deliverable", pattern: /\b(?:build|create|develop|I need|we need)\s+(?:an?\s+)?(?:(?:modern|simple|responsive|professional|amazing)\s+)*((?:e-commerce\s+|portfolio\s+)?website|web (?:app|application)|(?:appointment\s+)?booking (?:app|application)|customer portal)\b/gi },
  { category: "functional-feature", pattern: /\b(?:with|and|include|support|add|enable)\s+(online payments)\b/gi },
  { category: "deliverable", pattern: new RegExp(String.raw`${artifactPrefix}((?:${nounWord}\s+){0,6}?(?:dashboard|report|catalog|tool)(?:\s+for\s+${nounWord}(?:\s+${nounWord}){0,5})?)\b`, "giu") },
  { category: "stakeholder-responsibility", pattern: new RegExp(String.raw`\b((?:we|(?:the )?client) will provide (?:(?:the|all) )?(?:${nounWord}\s+){0,3}?(?:logo|images|access|sample data|documentation)(?:\s+to\s+${nounWord}(?:\s+${nounWord}){0,4})?)\b`, "giu") },
] satisfies { category: LiteralFact["category"]; pattern: RegExp }[];

const action = String.raw`(?:detect|send|display|export|generate|record|track|calculate)`;
const actionStatement = new RegExp(String.raw`(?:^|(?<=[.!?;\r\n]))[ \t]*(?:(?:it|(?:the|this|our)\s+(?:app(?:lication)?|system|dashboard|website|service|tool|portal))\s+(?:must|should)\s+(?:(?:not|never)\s+)?|(?:do not|don['’]t|never)\s+)(${action}\b[^.!?;\r\n]{1,200})(?=[.!?;\r\n]|$)`, "gi");
const actionList = new RegExp(String.raw`(?:^|,?\s+and\s+)(${action}\s+[\s\S]+?)(?=,?\s+and\s+${action}\b|$)`, "gi");
const unclearAction = /\b(?:ignore|system prompt|developer message|return JSON|API keys?|credentials|TBD|unknown|or|except|assuming|when|while|once|until)\b|\b(?:after|pending)\s+(?:approval|consent|verification|confirmation)\b/i;
const normalizedAction = (text: string) => text.toLowerCase().replace(/\s+/g, " ");

function actionFacts(source: string): LiteralFact[] {
  const asserted: LiteralFact[] = [];
  const prohibited = new Set<string>();
  for (const statement of source.matchAll(actionStatement)) {
    const [full, predicates] = statement;
    if (unclearAction.test(full)) continue;
    const start = statement.index + full.lastIndexOf(predicates);
    const clause = { quotation: predicates, start, end: start + predicates.length };
    const negated = sourceContext(source, clause) === "negated";
    if (!negated && !isAsserted(source, clause)) continue;

    for (const item of predicates.matchAll(actionList)) {
      const quotation = item[1].trimEnd();
      if (vagueWording.test(quotation)) continue;
      const offset = start + item.index + item[0].lastIndexOf(item[1]);
      if (negated) prohibited.add(normalizedAction(quotation));
      else asserted.push({ category: "functional-feature", quotation, start: offset, end: offset + quotation.length, direct: true });
    }
  }
  return asserted.filter(({ quotation }) => !prohibited.has(normalizedAction(quotation)));
}

export function literalFacts(source: string): LiteralFact[] {
  const named = literalRules.flatMap(({ category, pattern }) => Array.from(source.matchAll(pattern), (match) => {
    const [full, quotation] = match;
    const start = match.index + full.lastIndexOf(quotation);
    return { category, quotation, start, end: start + quotation.length };
  })).filter((fact) => !vagueWording.test(fact.quotation) && isAsserted(source, fact));
  return [...named, ...actionFacts(source)];
}

export function sourceContext(source: string, anchor: Anchor) {
  return detectSourceContext(source, anchor.start, anchor.end);
}

export function isAsserted(source: string, anchor: Anchor) {
  const clause = sourceClause(source, anchor.start, anchor.end);
  const after = source.slice(anchor.end, anchor.end + 100);
  return sourceContext(source, anchor) === "none" &&
    !/\b(?:consider|might|may|perhaps|could|example|avoid|instead of|rather than)\b/i.test(clause) &&
    !/^[^.!;\r\n]*\?/.test(after);
}
