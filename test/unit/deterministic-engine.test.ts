import { describe, expect, it, vi } from "vitest";
import { DeterministicExtractionEngine } from "@/modules/extraction/deterministic/engine";
import { DeterministicExtractionResultSchema, validateDeterministicCandidates } from "@/domains/deterministic";
import { extractMonetaryConstraints } from "@/modules/extraction/deterministic/monetary";

vi.mock("server-only", () => ({}));

describe("Deterministic extraction engine", () => {
  const engine = new DeterministicExtractionEngine();

  it("combines all extractors into a single result", async () => {
    const source = "Build a website with 5 pages by January 15, 2027. Budget $5,000 maximum. Do not store passwords.";
    const result = await engine.extract(source, { sourceText: source });

    expect(result.candidates.length).toBeGreaterThan(0);
    expect(result.metadata.method).toBe("deterministic");
    expect(result.metadata.inputSize).toBe(source.length);
    expect(result.metadata.candidateCount).toBe(result.candidates.length);

    // Validate against Zod schema
    const schemaResult = DeterministicExtractionResultSchema.safeParse(result);
    expect(schemaResult.success).toBe(true);
  });

  it("validates offsets against immutable source text", async () => {
    const source = "Budget ₹25,000 for the project.";
    const result = await engine.extract(source, { sourceText: source });

    for (const c of result.candidates) {
      expect(source.slice(c.start, c.end)).toBe(c.quotation);
    }
  });

  it("throws on offset mismatch — never silently repairs", () => {
    const source = "Budget ₹25,000 for the project.";
    const candidates = extractMonetaryConstraints(source);
    // Tamper with a quotation to force mismatch
    const tampered = candidates.map((c) => ({ ...c, quotation: "TAMPERED" }));
    expect(() => validateDeterministicCandidates(tampered, { sourceText: source })).toThrow();
  });

  it("handles empty source text gracefully", async () => {
    const result = await engine.extract("", { sourceText: "" });
    expect(result.candidates).toHaveLength(0);
    expect(result.metadata.candidateCount).toBe(0);
  });

  it("includes rule IDs and methods for provenance", async () => {
    const source = "The budget is $5,000.";
    const result = await engine.extract(source, { sourceText: source });

    for (const c of result.candidates) {
      expect(c.ruleId).toBeDefined();
      expect(c.method).toBeDefined();
      expect(["regex-monetary", "regex-quantity", "chrono-date", "regex-vague", "regex-negation", "regex-conditional"]).toContain(c.method);
    }
  });

  it("processes Indian currency expressions correctly", async () => {
    const source = "The budget is ₹1,25,000 and 2 lakh INR.";
    const result = await engine.extract(source, { sourceText: source });

    const inrCandidates = result.candidates.filter((c) => c.unit === "INR");
    expect(inrCandidates.length).toBeGreaterThanOrEqual(1);

    const lakh = result.candidates.find((c) => c.rawValue === "2 lakh INR");
    expect(lakh).toBeDefined();
    expect(lakh?.normalizedValue).toBe(200000);
  });

  it("processes vague terminology with distinct offsets", async () => {
    const source = "The system must be fast and scalable.";
    const result = await engine.extract(source, { sourceText: source });

    const vague = result.candidates.filter((c) => c.category === "vague-terminology");
    expect(vague.length).toBe(2);
    const canonicals = vague.map((c) => c.ruleId).sort();
    expect(canonicals).toContain("fast");
    expect(canonicals).toContain("scalable");
  });

  it("distinguishes negation from positive statements", async () => {
    const source = "Add SMS alerts. Do not store passwords.";
    const result = await engine.extract(source, { sourceText: source });

    const negated = result.candidates.filter((c) => c.context === "negated");
    expect(negated.length).toBeGreaterThan(0);
    expect(negated[0].category).toBe("negated-statement");
  });
});
