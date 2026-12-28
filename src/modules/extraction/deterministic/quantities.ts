import type {
  CharOffset,
  DeterministicCandidate,
  DeterministicCategory,
  ConstraintOperator,
  ConditionalContext,
  ExtractionMethod,
} from "@/domains/deterministic";
import { randomUUID } from "node:crypto";
import { detectSourceContext, precedingClause } from "./context";

/**
 * Spelled-out number words mapped to their integer values.
 */
const SPELLED_OUT_NUMBERS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000,
  million: 1_000_000,
};

/**
 * Unit keywords that indicate a quantity requirement (not an arbitrary number).
 */
const QUANTITY_UNITS: Record<string, string> = {
  pages: "pages",
  page: "pages",
  users: "users",
  user: "users",
  products: "products",
  product: "products",
  features: "features",
  feature: "features",
  items: "items",
  item: "items",
  modules: "modules",
  module: "modules",
  screens: "screens",
  screen: "screens",
  reports: "reports",
  report: "reports",
  dashboards: "dashboards",
  dashboard: "dashboards",
  integrations: "integrations",
  integration: "integrations",
  roles: "roles",
  role: "roles",
  permissions: "permissions",
  permission: "permissions",
  workflows: "workflows",
  workflow: "workflows",
};

/**
 * Phone number pattern — used to exclude arbitrary phone-like numbers.
 */
const PHONE_NUMBER_REGEX = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;

/**
 * Identifier-like pattern — excludes standalone numbers that look like IDs.
 */
const IDENTIFIER_REGEX = /\b(?:id|invoice|order|ticket|ref|reference|number|no)\s*[:#]\s*\d+/i;

/**
 * Constraint operator keywords.
 */
const OPERATOR_KEYWORDS: Record<string, ConstraintOperator> = {
  "at least": "minimum",
  "minimum": "minimum",
  "min": "minimum",
  "at most": "maximum",
  "maximum": "maximum",
  "max": "maximum",
  "exactly": "exact",
  "precisely": "exact",
  "around": "approximate",
  "about": "approximate",
  "approximately": "approximate",
  "roughly": "approximate",
};

/**
 * Parses a spelled-out number word into its integer value.
 */
function parseSpelledOut(word: string): number | null {
  return SPELLED_OUT_NUMBERS[word.toLowerCase()] ?? null;
}

/**
 * Detects whether the match appears to be a phone number rather than a quantity.
 */
function isPhoneNumber(sourceText: string, start: number, end: number): boolean {
  const extendedStart = Math.max(0, start - 5);
  const extendedEnd = Math.min(sourceText.length, end + 5);
  const extended = sourceText.slice(extendedStart, extendedEnd);
  return PHONE_NUMBER_REGEX.test(extended);
}

/**
 * Detects whether the match appears to be an identifier reference.
 */
function isIdentifier(sourceText: string, start: number, end: number): boolean {
  const extendedStart = Math.max(0, start - 20);
  const extended = sourceText.slice(extendedStart, end);
  return IDENTIFIER_REGEX.test(extended);
}

/**
 * Determines the constraint operator from surrounding text.
 */
function detectOperator(contextText: string): ConstraintOperator | null {
  const lower = contextText.toLowerCase();
  for (const [keyword, operator] of Object.entries(OPERATOR_KEYWORDS)) {
    if (lower.includes(keyword)) return operator;
  }
  return null;
}

/**
 * Builds a deterministic candidate.
 */
function buildCandidate(
  sourceText: string,
  start: CharOffset,
  end: CharOffset,
  category: DeterministicCategory,
  normalizedValue: string | number | null,
  rawValue: string | null,
  unit: string | null,
  operator: ConstraintOperator | null,
  context: ConditionalContext,
  method: ExtractionMethod,
  ruleId: string,
): DeterministicCandidate {
  const quotation = sourceText.slice(start, end);
  const ctxStart = Math.max(0, start - 60);
  const ctxEnd = Math.min(sourceText.length, end + 60);
  return {
    id: randomUUID(),
    category,
    quotation,
    start,
    end,
    normalizedValue,
    rawValue,
    unit,
    operator,
    context,
    method,
    ruleId,
    contextText: sourceText.slice(ctxStart, ctxEnd),
  };
}

/**
 * Extracts numeric quantities from source text. Only quantities associated
 * with recognized unit words produce candidates. Phone numbers and
 * identifier-like patterns are excluded.
 */
export function extractNumericQuantities(sourceText: string): DeterministicCandidate[] {
  const candidates: DeterministicCandidate[] = [];

  // Rule 1: Digit + unit (e.g. "5 pages", "100 users", "3 features")
  const digitUnitRegex = /(?<![\d,.+-])(\d+(?:,\d{3})*(?:\.\d+)?)[ \t]+(?:(?:separate|distinct|additional)[ \t]+)?([a-zA-Z]+)/gi;
  for (const match of sourceText.matchAll(digitUnitRegex)) {
    const [full, numberStr, unitWord] = match;
    const unit = QUANTITY_UNITS[unitWord.toLowerCase()];
    if (!Object.hasOwn(QUANTITY_UNITS, unitWord.toLowerCase())) continue;

    const start = match.index;
    const end = start + full.length;

    // Exclude phone numbers and identifiers
    if (isPhoneNumber(sourceText, start, end)) continue;
    if (isIdentifier(sourceText, start, end)) continue;

    const value = Number(numberStr.replace(/,/g, ""));
    if (!Number.isFinite(value) || value > Number.MAX_SAFE_INTEGER) continue;
    const preContext = precedingClause(sourceText, start);
    const context = detectSourceContext(sourceText, start, end);

    candidates.push(buildCandidate(
      sourceText, start, end, "numeric-quantity",
      value, numberStr, unit,
      detectOperator(preContext), context,
      "regex-quantity", "digit-unit",
    ));
  }

  // Rule 2: Spelled-out number + unit (e.g. "five pages", "ten users")
  const spelledUnitRegex = /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million)[ \t]+(?:(?:separate|distinct|additional)[ \t]+)?([a-zA-Z]+)/gi;
  for (const match of sourceText.matchAll(spelledUnitRegex)) {
    const [full, numberWord, unitWord] = match;
    const unit = QUANTITY_UNITS[unitWord.toLowerCase()];
    if (!Object.hasOwn(QUANTITY_UNITS, unitWord.toLowerCase())) continue;

    const start = match.index;
    const end = start + full.length;

    if (isPhoneNumber(sourceText, start, end)) continue;
    if (isIdentifier(sourceText, start, end)) continue;

    const value = parseSpelledOut(numberWord);
    if (value === null) continue;

    const preContext = precedingClause(sourceText, start);
    const context = detectSourceContext(sourceText, start, end);

    candidates.push(buildCandidate(
      sourceText, start, end, "numeric-quantity",
      value, numberWord, unit,
      detectOperator(preContext), context,
      "regex-quantity", "spelled-unit",
    ));
  }

  // Rule 3: Unit + digit (e.g. "pages: 5", "users = 10")
  const unitDigitRegex = /([a-zA-Z]+)\s*[:=]\s*(\d+(?:,\d{3})*(?:\.\d+)?)(?!\d|[,.]\d)/gi;
  for (const match of sourceText.matchAll(unitDigitRegex)) {
    const [full, unitWord, numberStr] = match;
    const unit = QUANTITY_UNITS[unitWord.toLowerCase()];
    if (!Object.hasOwn(QUANTITY_UNITS, unitWord.toLowerCase())) continue;

    const start = match.index;
    const end = start + full.length;

    if (isPhoneNumber(sourceText, start, end)) continue;
    if (isIdentifier(sourceText, start, end)) continue;

    const value = Number(numberStr.replace(/,/g, ""));
    if (!Number.isFinite(value) || value > Number.MAX_SAFE_INTEGER) continue;
    const preContext = precedingClause(sourceText, start);
    const context = detectSourceContext(sourceText, start, end);

    candidates.push(buildCandidate(
      sourceText, start, end, "numeric-quantity",
      value, numberStr, unit,
      detectOperator(preContext), context,
      "regex-quantity", "unit-digit",
    ));
  }

  return candidates;
}
