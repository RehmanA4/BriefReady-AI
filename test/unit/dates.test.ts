import { describe, expect, it } from "vitest";
import { extractDatesAndTimelines } from "@/modules/extraction/deterministic/dates";
import { validateDeterministicCandidates } from "@/domains/deterministic";

describe("Dates and timelines extractor", () => {
  const referenceDate = new Date("2026-12-28T10:00:00+05:30");

  it("extracts explicit calendar date", () => {
    const source = "Deliver by January 15, 2027.";
    const candidates = extractDatesAndTimelines(source, { referenceDate });
    const dateCandidate = candidates.find((c) => c.normalizedValue === "2027-01-15");
    expect(dateCandidate).toBeDefined();
    expect(dateCandidate?.quotation).toBe("January 15, 2027");
  });

  it("extracts relative duration (in two weeks)", () => {
    const source = "The first draft is due in two weeks.";
    const candidates = extractDatesAndTimelines(source, { referenceDate });
    const duration = candidates.find((c) => c.unit === "weeks");
    expect(duration).toBeDefined();
    expect(duration?.rawValue).toBe("two weeks");
  });

  it("extracts ASAP as approximate timeline", () => {
    const source = "Delivery ASAP.";
    const candidates = extractDatesAndTimelines(source, { referenceDate });
    const asap = candidates.find((c) => c.quotation === "ASAP");
    expect(asap).toBeDefined();
    expect(asap?.normalizedValue).toBeNull();
  });

  it("extracts 'soon' as approximate timeline", () => {
    const source = "Delivery soon.";
    const candidates = extractDatesAndTimelines(source, { referenceDate });
    const soon = candidates.find((c) => c.quotation === "soon");
    expect(soon).toBeDefined();
  });

  it("distinguishes durations from absolute deadlines", () => {
    const source = "Deliver by January 15, 2027. The draft is due in two weeks.";
    const candidates = extractDatesAndTimelines(source, { referenceDate });
    const absolute = candidates.find((c) => c.normalizedValue === "2027-01-15");
    const relative = candidates.find((c) => c.rawValue === "in two weeks");
    expect(absolute).toBeDefined();
    expect(relative).toBeDefined();
    expect(absolute?.normalizedValue).not.toBe(relative?.normalizedValue);
  });

  it("does not invent missing years for ambiguous dates", () => {
    const source = "Delivery when ready.";
    const candidates = extractDatesAndTimelines(source, { referenceDate });
    const ambiguous = candidates.filter((c) => c.quotation === "when ready");
    expect(ambiguous.length).toBe(0);
    expect(extractDatesAndTimelines("Delivery by January 15.", { referenceDate }))
      .toEqual([expect.objectContaining({ quotation: "January 15", normalizedValue: null })]);
  });

  it("validates UTF-16 offsets including emoji", () => {
    const source = "😀 Deliver by January 15, 2027.";
    const candidates = extractDatesAndTimelines(source, { referenceDate });
    const dateCandidate = candidates.find((c) => c.normalizedValue === "2027-01-15");
    expect(dateCandidate).toBeDefined();
    expect(source.slice(dateCandidate!.start, dateCandidate!.end)).toBe(dateCandidate!.quotation);
    const validated = validateDeterministicCandidates(candidates, { sourceText: source });
    expect(validated.length).toBe(candidates.length);
  });

  it("preserves original expression without normalization when unreliable", () => {
    const source = "Delivery soon.";
    const candidates = extractDatesAndTimelines(source, { referenceDate });
    const soon = candidates.find((c) => c.quotation === "soon");
    expect(soon?.normalizedValue).toBeNull();
    expect(soon?.rawValue).toBe("soon");
  });
});
