import { describe, expect, it } from "vitest";
import { extractNegationAndCondition } from "@/modules/extraction/deterministic/negation";
import { validateDeterministicCandidates } from "@/domains/deterministic";

describe("Negation and conditional context detector", () => {
  it("detects 'Do not' negation", () => {
    const source = "Do not add SMS alerts.";
    const candidates = extractNegationAndCondition(source);
    const negated = candidates.find((c) => c.quotation === "Do not");
    expect(negated).toBeDefined();
    expect(negated?.context).toBe("negated");
    expect(negated?.category).toBe("negated-statement");
  });

  it("detects 'must not' negation", () => {
    const source = "The system must not store passwords in plain text.";
    const candidates = extractNegationAndCondition(source);
    const negated = candidates.find((c) => c.quotation === "must not");
    expect(negated).toBeDefined();
    expect(negated?.context).toBe("negated");
  });

  it("detects 'without' negation", () => {
    const source = "Access without authentication is prohibited.";
    const candidates = extractNegationAndCondition(source);
    const negated = candidates.find((c) => c.quotation === "without");
    expect(negated).toBeDefined();
    expect(negated?.context).toBe("negated");
  });

  it("detects 'only if' conditional", () => {
    const source = "Add SSO only if the client approves.";
    const candidates = extractNegationAndCondition(source);
    const conditional = candidates.find((c) => c.quotation === "only if");
    expect(conditional).toBeDefined();
    expect(conditional?.context).toBe("conditional");
    expect(conditional?.category).toBe("conditional-statement");
  });

  it("detects 'if budget permits' conditional", () => {
    const source = "Add SMS notifications if budget permits.";
    const candidates = extractNegationAndCondition(source);
    const conditional = candidates.find((c) => c.quotation === "if budget permits");
    expect(conditional).toBeDefined();
    expect(conditional?.context).toBe("conditional");
  });

  it("detects 'unless' conditional", () => {
    const source = "Enable debug mode unless in production.";
    const candidates = extractNegationAndCondition(source);
    const conditional = candidates.find((c) => c.quotation === "unless");
    expect(conditional).toBeDefined();
    expect(conditional?.context).toBe("conditional");
  });

  it("preserves context without flipping negation to positive", () => {
    const source = "Do not add SMS alerts.";
    const candidates = extractNegationAndCondition(source);
    const negated = candidates.find((c) => c.context === "negated");
    expect(negated).toBeDefined();
    expect(negated?.quotation).toBe("Do not");
    // The quotation is preserved exactly — not flipped
    expect(negated?.quotation).not.toBe("add SMS alerts");
  });

  it("validates offsets against source text", () => {
    const source = "Do not add SMS alerts. If budget permits, add SSO.";
    const candidates = extractNegationAndCondition(source);
    for (const c of candidates) {
      expect(source.slice(c.start, c.end)).toBe(c.quotation);
    }
    const validated = validateDeterministicCandidates(candidates, { sourceText: source });
    expect(validated.length).toBe(candidates.length);
  });
});
