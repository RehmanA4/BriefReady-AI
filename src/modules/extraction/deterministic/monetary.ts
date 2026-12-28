import { randomUUID } from "node:crypto";
import type { ConstraintOperator, DeterministicCandidate } from "@/domains/deterministic";
import { detectSourceContext, precedingClause, sourceClause } from "./context";

const CURRENCIES: Record<string, string> = { "$": "USD", "₹": "INR", "€": "EUR", "£": "GBP" };
const MULTIPLIERS: Record<string, number> = {
  thousand: 1_000, lakh: 100_000, crore: 10_000_000, million: 1_000_000, billion: 1_000_000_000,
};
const AMOUNT = String.raw`(?:\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?(?![\d]|[,.]\d)`;
const MULTIPLIER = Object.keys(MULTIPLIERS).join("|");
const rangePattern = new RegExp(String.raw`([$₹€£])[ \t]*(${AMOUNT})[ \t]*(?:\b(?:to|through)\b|–|-)[ \t]*\1[ \t]*(${AMOUNT})\b`, "gi");
const amountPattern = new RegExp(String.raw`([$₹€£]|\b(?:USD|INR|EUR|GBP)\b)[ \t]*(${AMOUNT})(?:[ \t]+(${MULTIPLIER})\b)?\b|(?<![\d,.+-])(\b${AMOUNT})(?:[ \t]+(${MULTIPLIER}))?[ \t]+(USD|INR|EUR|GBP)\b`, "gi");

function parseAmount(amount: string, multiplier?: string): number {
  return Number(amount.replace(/,/g, "")) * (multiplier ? MULTIPLIERS[multiplier.toLowerCase()] : 1);
}

function operatorFor(source: string, start: number, end: number): ConstraintOperator | null {
  const before = precedingClause(source, start);
  const after = source.slice(end).match(/^[ \t]+(maximum|minimum)\b/i)?.[1]?.toLowerCase();
  const operator = [...before.matchAll(/\b(at least|minimum|min|at most|maximum|max|not more than|not exceed|no more than|around|about|approximately|roughly|exactly|precisely)\b/gi)].at(-1)?.[0].toLowerCase();
  if (operator === "at least" || operator === "minimum" || operator === "min") return "minimum";
  if (operator && /^(?:at most|maximum|max|not more than|not exceed|no more than)$/.test(operator)) return "maximum";
  if (operator === "exactly" || operator === "precisely") return "exact";
  if (operator) return "approximate";
  return after === "maximum" || after === "minimum" ? after : null;
}

export function extractMonetaryConstraints(source: string): DeterministicCandidate[] {
  const candidates: DeterministicCandidate[] = [];
  function add(start: number, quotation: string, currency: string, value: number | string, isRange = false) {
    const end = start + quotation.length;
    candidates.push({
      id: randomUUID(), category: "monetary-constraint", quotation, start, end,
      normalizedValue: value, rawValue: quotation, unit: CURRENCIES[currency] ?? currency.toUpperCase(),
      operator: isRange ? "range" : operatorFor(source, start, end),
      context: detectSourceContext(source, start, end),
      method: "regex-monetary", ruleId: isRange ? "budget-range" : "currency-amount",
      contextText: sourceClause(source, start, end),
    });
  }

  const ranges: Array<{ start: number; end: number }> = [];
  for (const match of source.matchAll(rangePattern)) {
    const [quotation, currency, low, high] = match;
    const lower = parseAmount(low);
    const upper = parseAmount(high);
    if (!Number.isFinite(lower) || !Number.isFinite(upper)) continue;
    ranges.push({ start: match.index, end: match.index + quotation.length });
    add(match.index, quotation, currency, `${lower}-${upper}`, true);
  }
  let rangeIndex = 0;
  for (const match of source.matchAll(amountPattern)) {
    const [quotation, prefix, leadingAmount, leadingMultiplier, trailingAmount, trailingMultiplier, suffix] = match;
    const start = match.index;
    while (rangeIndex < ranges.length && ranges[rangeIndex].end <= start) rangeIndex++;
    if (ranges[rangeIndex] && start >= ranges[rangeIndex].start && start < ranges[rangeIndex].end) continue;
    const value = parseAmount(leadingAmount ?? trailingAmount, leadingMultiplier ?? trailingMultiplier);
    if (Number.isFinite(value)) add(start, quotation, prefix ?? suffix, value);
  }

  return candidates;
}
