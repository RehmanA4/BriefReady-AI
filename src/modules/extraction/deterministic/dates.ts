import { parse as chronoParse } from "chrono-node";
import { randomUUID } from "node:crypto";
import type { DeterministicCandidate } from "@/domains/deterministic";
import { detectSourceContext, sourceClause } from "./context";

export interface DateExtractionOptions {
  referenceDate?: Date;
  timezone?: string | number;
}

const APPROXIMATE_TIMELINE = /\b(?:as soon as possible|ASAP|soon|urgently|immediately|promptly|at the earliest)\b/gi;
const NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
  fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
};
const DURATIONS = new RegExp(
  `(?<![\\d,.+-])\\b(\\d+(?:,\\d{3})*|${Object.keys(NUMBERS).join("|")})[ \\t]+(second|minute|hour|day|week|month|year)s?\\b`,
  "gi",
);

export function extractDatesAndTimelines(
  source: string,
  { referenceDate = new Date(), timezone }: DateExtractionOptions = {},
): DeterministicCandidate[] {
  const candidates: DeterministicCandidate[] = [];
  function add(start: number, quotation: string, normalizedValue: string | number | null, unit: string | null, ruleId: string) {
    const end = start + quotation.length;
    candidates.push({
      id: randomUUID(), category: "date-timeline", quotation, start, end,
      normalizedValue, rawValue: quotation, unit, operator: null,
      context: detectSourceContext(source, start, end),
      method: "chrono-date", ruleId, contextText: sourceClause(source, start, end),
    });
  }

  for (const result of chronoParse(source, { instant: referenceDate, timezone })) {
    const { start, end, text, index } = result;
    // A calendar date needs all components explicitly supported, including a four-digit year.
    const explicitDate = !end && /\b\d{4}\b/.test(text) &&
      start.isCertain("year") && start.isCertain("month") && start.isCertain("day");
    const components = explicitDate ? [start.get("year"), start.get("month"), start.get("day")] : [];
    const date = components.length > 0 ? components.map((part) => String(part).padStart(2, "0")).join("-") : null;
    add(index, text, date, null, "chrono-parse");
  }
  for (const match of source.matchAll(APPROXIMATE_TIMELINE)) {
    add(match.index, match[0], null, "timeline", "approximate-timeline");
  }
  for (const match of source.matchAll(DURATIONS)) {
    const [quotation, amount, unit] = match;
    const value = NUMBERS[amount.toLowerCase()] ?? Number(amount.replace(/,/g, ""));
    if (!Number.isSafeInteger(value)) continue;
    add(match.index, quotation, value, `${unit.toLowerCase()}s`, "duration");
  }
  return candidates;
}
