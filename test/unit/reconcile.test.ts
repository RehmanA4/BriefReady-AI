import { describe, expect, it, vi } from "vitest";
import { reconcileCandidates } from "@/modules/extraction/hybrid/reconcile";
import { ExtractionResponseSchema } from "@/domains/extraction";
import { DeterministicExtractionEngine } from "@/modules/extraction/deterministic/engine";

vi.mock("server-only", () => ({}));

describe("Hybrid reconciliation", () => {
  const engine = new DeterministicExtractionEngine();

  it("preserves semantic-only candidates", async () => {
    const semantic = ExtractionResponseSchema.parse({
      candidates: [{ category: "deliverable", description: "A website", quotation: null, proposedInterpretation: null, explicitness: "explicit", structuredValue: null, ambiguityExplanation: null, suggestedClarification: null }],
      missingDecisions: [],
    });
    const deterministic = await engine.extract("", { sourceText: "" });

    const { candidates } = reconcileCandidates(semantic, deterministic, "");
    const semanticOnly = candidates.filter((c) => c.provenance === "semantic-only");
    expect(semanticOnly.length).toBe(1);
    expect(semanticOnly[0].category).toBe("deliverable");
  });

  it("preserves deterministic-only candidates", async () => {
    const semantic = ExtractionResponseSchema.parse({
      candidates: [],
      missingDecisions: [],
    });
    const source = "The budget is $5,000.";
    const deterministic = await engine.extract(source, { sourceText: source });

    const { candidates } = reconcileCandidates(semantic, deterministic, source);
    const detOnly = candidates.filter((c) => c.provenance === "deterministic-only");
    expect(detOnly.length).toBeGreaterThan(0);
    expect(detOnly[0].category).toBe("monetary-constraint");
  });

  it("detects exact duplicates and marks as both", async () => {
    const source = "The budget is $5,000.";
    const semantic = ExtractionResponseSchema.parse({
      candidates: [{ category: "budget", description: "Budget $5,000", quotation: "$5,000", proposedInterpretation: null, explicitness: "explicit", structuredValue: null, ambiguityExplanation: null, suggestedClarification: null }],
      missingDecisions: [],
    });
    const deterministic = await engine.extract(source, { sourceText: source });

    const { candidates, duplicates } = reconcileCandidates(semantic, deterministic, source);
    expect(duplicates).toBe(1);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({ provenance: "both", normalizedValue: 5000, unit: "USD" });
  });

  it("preserves contradictory values independently (5 pages vs 10 pages)", async () => {
    const source = "Build a website with five pages. It must contain ten pages.";
    const semantic = ExtractionResponseSchema.parse({
      candidates: [],
      missingDecisions: [],
    });
    const deterministic = await engine.extract(source, { sourceText: source });

    const { candidates, disagreements } = reconcileCandidates(semantic, deterministic, source);
    const pageCandidates = candidates.filter((c) => c.unit === "pages");
    expect(pageCandidates.length).toBe(2);
    expect(pageCandidates[0].normalizedValue).not.toBe(pageCandidates[1].normalizedValue);
    expect(disagreements).toBe(1);
    expect(pageCandidates[0].relationships[0].targetId).toBe(pageCandidates[1].id);
  });

  it("does not merge negated and positive statements", async () => {
    const source = "The system needs 5 users. Do not store passwords.";
    const semantic = ExtractionResponseSchema.parse({
      candidates: [],
      missingDecisions: [],
    });
    const deterministic = await engine.extract(source, { sourceText: source });

    const { candidates } = reconcileCandidates(semantic, deterministic, source);
    const negated = candidates.filter((c) => c.context === "negated");
    const positive = candidates.filter((c) => c.context === "none");
    expect(negated.length).toBeGreaterThan(0);
    expect(positive.length).toBeGreaterThan(0);
    // Both are preserved independently
    expect(candidates.length).toBe(negated.length + positive.length);
  });

  it("preserves vague terminology as separate ambiguity signal", async () => {
    const source = "Build a modern website.";
    const semantic = ExtractionResponseSchema.parse({
      candidates: [],
      missingDecisions: [],
    });
    const deterministic = await engine.extract(source, { sourceText: source });

    const { candidates } = reconcileCandidates(semantic, deterministic, source);
    const vague = candidates.filter((c) => c.category === "vague-terminology");
    expect(vague.length).toBe(1);
    expect(vague[0].quotation).toBe("modern");
    // Vague terminology is not auto-confirmed — it's preserved for review
    expect(vague[0].provenance).toBe("deterministic-only");
  });

  it("records extraction provenance", async () => {
    const source = "The budget is $5,000.";
    const semantic = ExtractionResponseSchema.parse({
      candidates: [{ category: "budget", description: "Budget", quotation: "$5,000", proposedInterpretation: null, explicitness: "explicit", structuredValue: null, ambiguityExplanation: null, suggestedClarification: null }],
      missingDecisions: [],
    });
    const deterministic = await engine.extract(source, { sourceText: source });

    const { candidates } = reconcileCandidates(semantic, deterministic, source);
    for (const c of candidates) {
      expect(["semantic-only", "deterministic-only", "both"]).toContain(c.provenance);
      expect(Array.isArray(c.methods)).toBe(true);
      expect(Array.isArray(c.ruleIds)).toBe(true);
    }
  });

  it("does not automatically confirm candidates when both methods agree", async () => {
    const source = "The budget is $5,000.";
    const semantic = ExtractionResponseSchema.parse({
      candidates: [{ category: "budget", description: "Budget", quotation: "$5,000", proposedInterpretation: null, explicitness: "explicit", structuredValue: null, ambiguityExplanation: null, suggestedClarification: null }],
      missingDecisions: [],
    });
    const deterministic = await engine.extract(source, { sourceText: source });

    const { candidates } = reconcileCandidates(semantic, deterministic, source);
    const both = candidates.filter((c) => c.provenance === "both");
    expect(both).toHaveLength(1);
    // Both-method agreement records provenance but does not set confirmation
    for (const c of both) {
      expect(c.provenance).toBe("both");
      expect(c).not.toHaveProperty("classification");
    }
  });

  it("anchors a merged quotation to its own complete UTF-16 span", async () => {
    const source = "🚀 The maximum budget is ₹25,000.";
    const quotation = "The maximum budget is ₹25,000";
    const semantic = ExtractionResponseSchema.parse({
      candidates: [{ category: "budget", quotation, description: "Budget cap", explicitness: "explicit" }],
      missingDecisions: [],
    });
    const deterministic = await engine.extract(source);
    const { candidates } = reconcileCandidates(semantic, deterministic, source);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({ provenance: "both", quotation, start: 3, end: 3 + quotation.length });
  });

  it("preserves distinct values and avoids choosing an occurrence of a repeated quotation", async () => {
    const source = "Five pages. Five pages.";
    const deterministic = await engine.extract(source);
    const semantic = ExtractionResponseSchema.parse({
      candidates: [{ category: "quantity", quotation: "Five pages", description: "Page count", explicitness: "explicit", structuredValue: 10 }],
      missingDecisions: [],
    });
    const { candidates, duplicates } = reconcileCandidates(semantic, deterministic, source);
    expect(duplicates).toBe(0);
    expect(candidates.map((c) => c.normalizedValue)).toEqual([10, 5, 5]);
    expect(candidates[0]).toMatchObject({ start: null, end: null, provenance: "semantic-only" });
  });

  it("keeps a differing model value even when its source quotation is uniquely anchored", async () => {
    const source = "Build five pages.";
    const deterministic = await engine.extract(source);
    const semantic = ExtractionResponseSchema.parse({
      candidates: [{ category: "quantity", quotation: "five pages", description: "Page count", explicitness: "explicit", structuredValue: 10 }],
      missingDecisions: [],
    });
    const { candidates, duplicates } = reconcileCandidates(semantic, deterministic, source);
    expect(duplicates).toBe(0);
    expect(candidates.map(({ normalizedValue }) => normalizedValue)).toEqual([10, 5]);
  });

  it("keeps ASAP unnormalized even if a model proposes a calendar date", async () => {
    const source = "🚀 Deliver ASAP.";
    const deterministic = await engine.extract(source);
    const semantic = ExtractionResponseSchema.parse({
      candidates: [{
        category: "timeline", quotation: "ASAP", description: "Delivery deadline",
        explicitness: "ambiguous", structuredValue: "2027-01-01",
      }],
      missingDecisions: [],
    });
    const { candidates } = reconcileCandidates(semantic, deterministic, source);
    expect(candidates).toContainEqual(expect.objectContaining({
      category: "timeline", provenance: "both", quotation: "ASAP", start: 11, end: 15,
      normalizedValue: null, structuredValue: "2027-01-01", explicitness: "ambiguous",
    }));
  });
});
