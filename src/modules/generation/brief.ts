import type { ClassificationResult, ClassifiedRequirement } from "@/domains/classification";
import { matchesSourceQuotation } from "@/domains/offsets";
import { contextualClauses, sourceClause } from "@/modules/extraction/deterministic/context";

interface BriefItem {
  text: string;
  quotation?: string;
}

interface BriefSection {
  heading: string;
  items: BriefItem[];
}

export interface Deliverable extends BriefItem {
  id: string;
  quotation: string;
}

export interface GeneratedBrief {
  sections: BriefSection[];
  deliverables: Deliverable[];
  hasContent: boolean;
}

const sectionOrder = [
  "Confirmed Developer Deliverables",
  "Budget",
  "Timeline",
  "Client Responsibilities",
  "Technical Constraints",
  "Acceptance Criteria",
  "Other Confirmed Requirements",
  "Exclusions and Negative Constraints",
  "Conditional Requirements",
  "To be Confirmed",
] as const;

type SectionHeading = typeof sectionOrder[number];

function confirmedSection(category: string): SectionHeading {
  switch (category) {
    case "deliverable":
    case "functional-feature":
      return "Confirmed Developer Deliverables";
    case "budget":
    case "monetary-constraint":
      return "Budget";
    case "timeline":
    case "date-timeline":
      return "Timeline";
    case "stakeholder-responsibility":
      return "Client Responsibilities";
    case "technical-constraint":
      return "Technical Constraints";
    case "acceptance-criteria":
      return "Acceptance Criteria";
    default:
      return "Other Confirmed Requirements";
  }
}

function evidenceFor(source: string, { quotation, start, end }: ClassifiedRequirement) {
  return quotation !== null && start !== null && end !== null &&
    matchesSourceQuotation(source, { start, end }, quotation) ? { quotation, start, end } : null;
}

/** Derive the brief and checklist from the same analysis and source snapshot. */
export function generateBrief(result: Pick<ClassificationResult, "requirements" | "missingDecisions">, source: string): GeneratedBrief {
  const groups = new Map<SectionHeading, BriefItem[]>();
  const deliverables: Deliverable[] = [];
  function add(heading: SectionHeading, item: BriefItem) {
    const items = groups.get(heading);
    if (items) items.push(item);
    else groups.set(heading, [item]);
  }
  const seenContext = new Set<string>();

  for (const requirement of result.requirements) {
    const evidence = evidenceFor(source, requirement);
    const hasConflict = requirement.conflictStatus === "open";
    if (!evidence) {
      add("To be Confirmed", { text: "A candidate needs verified source evidence." });
      continue;
    }

    const { quotation, start, end } = evidence;
    if (hasConflict) {
      add("To be Confirmed", { text: requirement.description, quotation });
    } else if (requirement.context !== "none") {
      const heading = requirement.context === "negated" ? "Exclusions and Negative Constraints" : "Conditional Requirements";
      const clauses = contextualClauses(source, start, end, requirement.context);
      for (const text of clauses.length ? clauses : [sourceClause(source, start, end).trim()]) {
        const key = `${heading}:${text}`;
        if (seenContext.has(key)) continue;
        seenContext.add(key);
        add(heading, { text, quotation: text.includes(quotation) ? quotation : text });
      }
    } else if (requirement.classification === "confirmed") {
      const heading = confirmedSection(requirement.category);
      const item = { text: requirement.description, quotation };
      add(heading, item);
      if (heading === "Confirmed Developer Deliverables") {
        deliverables.push({ id: requirement.id, ...item });
      }
    } else {
      add("To be Confirmed", { text: requirement.description, quotation });
    }
  }

  for (const decision of result.missingDecisions) {
    add("To be Confirmed", { text: decision.decision });
  }

  const sections = sectionOrder.flatMap((heading) => {
    const items = groups.get(heading);
    return items ? [{ heading, items }] : [];
  });
  return { sections, deliverables, hasContent: sections.length > 0 };
}

export function formatBriefAsText(brief: GeneratedBrief): string {
  if (!brief.hasContent) return "No content available for brief generation.";

  const lines = ["# Project Brief", ""];
  for (const section of brief.sections) {
    lines.push(`## ${section.heading}`, "");
    for (const item of section.items) {
      lines.push(`- ${item.text.replaceAll("\n", "\n  ")}`);
      if (item.quotation) {
        lines.push(`  Source: "${item.quotation}"`);
      }
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}
