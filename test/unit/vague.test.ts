import { describe, expect, it } from "vitest";
import { extractVagueTerminology } from "@/modules/extraction/deterministic/vague";
import { validateDeterministicCandidates } from "@/domains/deterministic";

describe("Vague terminology detector", () => {
  it("detects 'modern' as vague terminology", () => {
    const source = "Build a modern e-commerce website.";
    const candidates = extractVagueTerminology(source);
    const modern = candidates.find((c) => c.quotation === "modern");
    expect(modern).toBeDefined();
    expect(modern?.ruleId).toBe("modern");
  });

  it("detects multiple vague terms", () => {
    const source = "The system must be fast, scalable, and secure.";
    const candidates = extractVagueTerminology(source);
    const canonicals = candidates.map((c) => c.ruleId).sort();
    expect(canonicals).toContain("fast");
    expect(canonicals).toContain("scalable");
    expect(canonicals).toContain("secure");
  });

  it("detects 'high quality' as a single phrase", () => {
    const source = "The design must be high quality.";
    const candidates = extractVagueTerminology(source);
    const hq = candidates.find((c) => c.quotation === "high quality");
    expect(hq).toBeDefined();
    expect(hq?.ruleId).toBe("high quality");
  });

  it("detects repeated 'secure' occurrences with distinct offsets", () => {
    const source = "The login page must be secure. The dashboard must also be secure.";
    const candidates = extractVagueTerminology(source);
    const secure = candidates.filter((c) => c.quotation === "secure");
    expect(secure.length).toBe(2);
    expect(secure[0].start).not.toBe(secure[1].start);
    expect(secure[0].end).not.toBe(secure[1].end);
  });

  it("preserves exact matched phrase and context", () => {
    const source = "Build a modern website.";
    const candidates = extractVagueTerminology(source);
    const modern = candidates[0];
    expect(modern.quotation).toBe("modern");
    expect(modern.contextText).toContain("modern");
    expect(modern.rawValue).toBe("modern");
  });

  it("does not flag every occurrence as ambiguous — just flags for review", () => {
    const source = "The secure login page requires secure credentials.";
    const candidates = extractVagueTerminology(source);
    expect(candidates.length).toBeGreaterThan(0);
    // All vague-term candidates have context "none" by default
    for (const c of candidates) {
      expect(["none", "negated", "conditional"]).toContain(c.context);
    }
  });

  it("validates offsets against source text", () => {
    const source = "The system must be fast.";
    const candidates = extractVagueTerminology(source);
    for (const c of candidates) {
      expect(source.slice(c.start, c.end)).toBe(c.quotation);
    }
    const validated = validateDeterministicCandidates(candidates, { sourceText: source });
    expect(validated.length).toBe(candidates.length);
  });
});
