import { extractDatesAndTimelines } from "@/modules/extraction/deterministic/dates";
import { extractMonetaryConstraints } from "@/modules/extraction/deterministic/monetary";
import { sourceClause } from "@/modules/extraction/deterministic/context";
import { isAsserted, literalFacts, sourceContext, type Anchor } from "./source-facts";

export function anchors(source: string, expression: RegExp): Anchor[] {
  return Array.from(source.matchAll(expression), (match) => ({
    quotation: match[0], start: match.index, end: match.index + match[0].length,
  }));
}

export function questionContext(source: string) {
  const clauses = (expression: RegExp) => anchors(source, expression)
    .filter((anchor) => isAsserted(source, anchor))
    .map(({ start, end }) => sourceClause(source, start, end));
  const asserted = (expression: RegExp) => anchors(source, expression).find((anchor) => isAsserted(source, anchor));
  const deliverable = literalFacts(source).find((fact) => fact.category === "deliverable");
  const commerce = asserted(/\be-commerce\b/gi);
  const payments = asserted(/\b(?:online payments?|card payments?|payment processing|(?:accept|support|enable) payments?)\b/gi);
  const gateway = clauses(/\b(?:stripe|paypal|razorpay|square|adyen|braintree|payu|payment gateway|processor)\b/gi)
    .some((clause) => !/\b(?:or|versus|vs|TBD|choose|undecided|pending|not selected)\b/i.test(clause) &&
      (/\b(?:payments?|checkout|gateway|processor)\b/i.test(clause) ||
        /^\s*(?:use|integrate)\s+(?:stripe|paypal|razorpay|square|adyen|braintree|payu)\s*$/i.test(clause)) &&
      /\b(?:(?:via|using|use|integrate|through|with)\s+(?:the\s+)?(?:stripe|paypal|razorpay|square|adyen|braintree|payu)|(?:stripe|paypal|razorpay|square|adyen|braintree|payu)\s+(?:is|as|will be)\s+|(?:payment gateway|processor)\s*(?::|is)\s*[\w-]+)/i.test(clause));
  const date = extractDatesAndTimelines(source).some((item) => item.normalizedValue !== null &&
    isAsserted(source, item) &&
    /\b(?:deliver(?:y|ed)?|deadline|due|launch|ship|finish|complete)\b/i.test(item.contextText ?? ""));
  const noDeadline = /\b(?:no (?:fixed |hard )?deadline|no delivery date required|no deadline applies)\b/i.test(source);
  const budget = extractMonetaryConstraints(source).some((item) => {
    const clause = sourceClause(source, item.start, item.end);
    return /\b(?:budget|spend|cost cap|project cost|maximum)\b/i.test(clause) &&
      (isAsserted(source, item) || (item.operator === "maximum" && /\bdo not exceed\b/i.test(clause) && !/\b(?:if|unless)\b/i.test(clause)));
  }) || /\b(?:no budget limit|no fixed budget|budget is unlimited|no budget cap)\b/i.test(source);
  const assetAssignments = clauses(/\b(?:provide|supply|deliver|supplied|provided|owned)\b/gi)
    .filter((clause) => !/\b(?:TBD|undecided|unknown|not yet determined)\b/i.test(clause) &&
      /\b(?:we|client|customer|developer|design team|content team|agency|us)\b/i.test(clause));
  const allAssets = assetAssignments.some((clause) => /\b(?:all (?:project |site |product )?(?:assets|content)|all materials)\b/i.test(clause));
  const images = allAssets || assetAssignments.some((clause) => /\b(?:images|photos|photographs|product photography)\b/i.test(clause));
  const copy = allAssets || assetAssignments.some((clause) => /\b(?:copy|content|descriptions|text)\b/i.test(clause));
  const logo = allAssets || assetAssignments.some((clause) => /\blogo\b/i.test(clause)) ||
    Boolean(asserted(/\b(?:the )?(?:client|customer|we)\s+(?:retains?|owns?)\s+(?:the\s+)?logo\b/gi));
  const logoMention = asserted(/\blogo\b/gi);
  const designSpecified = clauses(/#[0-9a-f]{3,8}\b|\b(?:style guide|brand guidelines|reference design|design reference|mockups?|wireframes?)\b/gi)
    .some((clause) => !/\b(?:TBD|undecided|pending)\b/i.test(clause) &&
      /(?:#[0-9a-f]{3,8}\b|https?:\/\/|\b(?:follow|use|provided|attached|approved)\b)/i.test(clause));
  const acceptance = anchors(source, /\b(?:acceptance(?: criteria| tests?)?|sign[- ]?off|definition of done|approve(?:d)? only)\b/gi)
    .filter((anchor) => sourceContext(source, anchor) !== "negated")
    .map(({ start, end }) => sourceClause(source, start, end))
    .some((clause) => /(?:\b(?:requires?|when|once|only if|means)\s+|:\s*)\S/i.test(clause) &&
      !/\b(?:TBD|undecided|unspecified|pending)\b/i.test(clause));
  const pagesNamed = clauses(/\b(?:pages?\s*(?::|are)|(?:pages?|site)\s+include)\b|\bpages?\s*:/gi)
    .some((clause) => /\b(?:home|about|contact|products?|checkout|pricing|services?|portfolio)\b/i.test(clause));

  return {
    deliverable, commerce, payments, gateway, deadline: date || noDeadline, budget,
    images, copy, logo, logoMention, designSpecified, acceptance, pagesNamed,
    deadlineWording: anchors(source, /\b(?:ASAP|soon|urgently|as soon as possible)\b/gi)
      .find((anchor) => sourceContext(source, anchor) === "none"),
  };
}
