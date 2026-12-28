import { describe, expect, it } from "vitest";
import { extractMonetaryConstraints } from "@/modules/extraction/deterministic/monetary";
import { validateDeterministicCandidates } from "@/domains/deterministic";

describe("Monetary constraints extractor", () => {
  it("extracts currency symbol + amount (USD)", () => {
    const source = "The budget is $5,000 for the project.";
    const candidates = extractMonetaryConstraints(source);
    const usd = candidates.find((c) => c.unit === "USD");
    expect(usd).toBeDefined();
    expect(usd?.quotation).toBe("$5,000");
    expect(usd?.normalizedValue).toBe(5000);
    expect(source.slice(usd!.start, usd!.end)).toBe(usd!.quotation);
  });

  it("extracts INR with rupee symbol", () => {
    const source = "The maximum budget is ₹25,000.";
    const candidates = extractMonetaryConstraints(source);
    const inr = candidates.find((c) => c.unit === "INR" && c.rawValue === "₹25,000");
    expect(inr).toBeDefined();
    expect(inr?.normalizedValue).toBe(25000);
    expect(inr?.operator).toBe("maximum");
  });

  it("extracts Indian numbering: 2 lakh INR", () => {
    const source = "The budget is 2 lakh INR for maintenance.";
    const candidates = extractMonetaryConstraints(source);
    const lakh = candidates.find((c) => c.rawValue === "2 lakh INR");
    expect(lakh).toBeDefined();
    expect(lakh?.normalizedValue).toBe(200000);
    expect(lakh?.unit).toBe("INR");
  });

  it("extracts crore multiplier", () => {
    const source = "The project costs 1.5 crore USD.";
    const candidates = extractMonetaryConstraints(source);
    const crore = candidates.find((c) => c.rawValue?.includes("crore"));
    expect(crore).toBeDefined();
    expect(crore?.normalizedValue).toBe(15000000);
  });

  it("extracts maximum budget with operator", () => {
    const source = "The maximum budget is $10,000.";
    const candidates = extractMonetaryConstraints(source);
    const max = candidates.find((c) => c.rawValue === "$10,000");
    expect(max).toBeDefined();
    expect(max?.operator).toBe("maximum");
  });

  it("extracts budget range", () => {
    const source = "The budget ranges from $5,000 to $10,000.";
    const candidates = extractMonetaryConstraints(source);
    const range = candidates.find((c) => c.operator === "range");
    expect(range).toBeDefined();
    expect(range?.quotation).toBe("$5,000 to $10,000");
    expect(candidates).toHaveLength(1);
  });

  it("handles ungrouped and lowercase currency expressions without partial amounts", () => {
    const source = "Budget inr 25000. Hosting costs 1000 usd. Design costs €1200.50.";
    const amounts = extractMonetaryConstraints(source);
    expect(amounts.map(({ normalizedValue, unit }) => [normalizedValue, unit])).toEqual([
      [25000, "INR"], [1000, "USD"], [1200.5, "EUR"],
    ]);
  });

  it("detects negated budget statement", () => {
    const source = "Do not exceed $15,000 for licensing.";
    const candidates = extractMonetaryConstraints(source);
    const negated = candidates.find((c) => c.rawValue === "$15,000");
    expect(negated).toBeDefined();
    expect(negated?.context).toBe("negated");
    expect(negated?.operator).toBe("maximum");
  });

  it("does not assume currency when not identifiable", () => {
    const source = "The cost is some money.";
    const candidates = extractMonetaryConstraints(source);
    expect(candidates).toHaveLength(0);
  });

  it("validates offsets against source text", () => {
    const source = "Budget ₹1,25,000 for development.";
    const candidates = extractMonetaryConstraints(source);
    for (const c of candidates) {
      expect(source.slice(c.start, c.end)).toBe(c.quotation);
    }
    const validated = validateDeterministicCandidates(candidates, { sourceText: source });
    expect(validated.length).toBe(candidates.length);
  });

  it("throws on offset mismatch (never silently repairs)", () => {
    const source = "Budget ₹1,25,000.";
    const candidates = extractMonetaryConstraints(source);
    // Tamper with a quotation to force mismatch
    const tampered = candidates.map((c) => ({ ...c, quotation: "TAMPERED" }));
    expect(() => validateDeterministicCandidates(tampered, { sourceText: source })).toThrow();
  });
});
