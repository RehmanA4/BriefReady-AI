import { describe, expect, it } from "vitest";
import { extractNumericQuantities } from "@/modules/extraction/deterministic/quantities";
import { validateDeterministicCandidates } from "@/domains/deterministic";

describe("Numeric quantities extractor", () => {
  it("extracts digit + unit (pages)", () => {
    const source = "Build a website with five pages.";
    const candidates = extractNumericQuantities(source);
    // "five" is spelled out, so digit regex won't match; spelled-unit will
    const spelled = candidates.find((c) => c.rawValue === "five");
    expect(spelled).toBeDefined();
    expect(spelled?.normalizedValue).toBe(5);
    expect(spelled?.unit).toBe("pages");
  });

  it("extracts digit + unit (100 users)", () => {
    const source = "The system needs 100 users.";
    const candidates = extractNumericQuantities(source);
    const users = candidates.find((c) => c.rawValue === "100" && c.unit === "users");
    expect(users).toBeDefined();
    expect(users?.normalizedValue).toBe(100);
    expect(users?.quotation).toBe("100 users");
  });

  it("extracts multiple quantities (5 users and 3 roles)", () => {
    const source = "The system needs 5 users and 3 roles.";
    const candidates = extractNumericQuantities(source);
    const byUnit = new Map(candidates.map((c) => [c.unit!, c]));
    expect(byUnit.get("users")?.normalizedValue).toBe(5);
    expect(byUnit.get("roles")?.normalizedValue).toBe(3);
  });

  it("excludes phone numbers", () => {
    const source = "Contact +1-555-123-4567 for support.";
    const candidates = extractNumericQuantities(source);
    const phone = candidates.find((c) => c.quotation.includes("555"));
    expect(phone).toBeUndefined();
  });

  it("excludes identifier-like patterns", () => {
    const source = "Invoice #INV-2026-001 was paid.";
    const candidates = extractNumericQuantities(source);
    const invoice = candidates.find((c) => c.quotation.includes("INV"));
    expect(invoice).toBeUndefined();
  });

  it("extracts spelled-out number with unit", () => {
    const source = "We need ten pages.";
    const candidates = extractNumericQuantities(source);
    const pages = candidates.find((c) => c.unit === "pages");
    expect(pages).toBeDefined();
    expect(pages?.normalizedValue).toBe(10);
  });

  it("keeps an ungrouped count and matches a supported modifier before the unit", () => {
    const source = "Support 1250 users. Provide ten separate pages.";
    expect(extractNumericQuantities(source).map(({ normalizedValue, quotation }) => [normalizedValue, quotation])).toEqual([
      [1250, "1250 users"], [10, "ten separate pages"],
    ]);
  });

  it("validates offsets against source text", () => {
    const source = "The system needs 5 users.";
    const candidates = extractNumericQuantities(source);
    for (const c of candidates) {
      expect(source.slice(c.start, c.end)).toBe(c.quotation);
    }
    const validated = validateDeterministicCandidates(candidates, { sourceText: source });
    expect(validated.length).toBe(candidates.length);
  });

  it("detects constraint operator for quantities", () => {
    const source = "At least 5 users are required.";
    const candidates = extractNumericQuantities(source);
    const min = candidates.find((c) => c.operator === "minimum");
    expect(min).toBeDefined();
    expect(min?.normalizedValue).toBe(5);
  });
});
