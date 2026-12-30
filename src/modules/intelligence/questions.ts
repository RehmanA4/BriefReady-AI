import "server-only";

import { randomUUID } from "node:crypto";
import { matchesSourceQuotation } from "@/domains/offsets";
import type { ClassificationResult, ClassifiedRequirement } from "@/domains/classification";
import {
  QuestionnaireResultSchema, priorityOrder, type ClarificationQuestion, type QuestionnaireResult,
} from "@/domains/clarification";
import { sourceClause } from "@/modules/extraction/deterministic/context";
import { isAsserted, sourceContext, type Anchor } from "./source-facts";
import { anchors, questionContext } from "./question-context";

type Analysis = Pick<ClassificationResult, "requirements" | "missingDecisions" | "metadata">;
type QuestionDraft = Pick<ClarificationQuestion, "category" | "question" | "priority" | "reason" | "source">;

const plans = {
  gateway: { category: "technical", priority: "high", question: "Which payment gateway should handle online payments?", reason: "The requested payment integration needs a provider." },
  deadline: { category: "deadline", priority: "high", question: "What is the delivery deadline?", reason: "The delivery date is unspecified." },
  budget: { category: "budget", priority: "high", question: "What is the maximum project budget?", reason: "A project budget cap is unspecified." },
  design: { category: "feature", priority: "medium", question: "What should a modern design look like? Please share a reference or style guide.", reason: "The requested design style is open to interpretation." },
  content: { category: "ownership", priority: "medium", question: "Who will supply the product images and descriptions?", reason: "Responsibility for the requested store content is unspecified." },
  logo: { category: "ownership", priority: "medium", question: "Who will supply the logo?", reason: "The source mentions a logo without identifying its supplier." },
  acceptance: { category: "acceptance", priority: "medium", question: "What must the deliverable demonstrate for you to accept it?", reason: "Acceptance checks are unspecified." },
  pages: { category: "scope", priority: "medium", question: "Which pages should the website include?", reason: "The source gives a page count without identifying the pages." },
} satisfies Record<string, Omit<QuestionDraft, "source">>;

type Topic = keyof typeof plans;

function decisionTopic(decision: string): Topic | null {
  if (/\b(?:gateway|processor|payment provider|payment integration)\b/i.test(decision)) return "gateway";
  if (/\b(?:deadline|timeline|delivery date|target date|delivery schedule)\b/i.test(decision)) return "deadline";
  if (/\b(?:budget|cost cap|spending limit)\b/i.test(decision)) return "budget";
  if (/\b(?:design|style|references|modern)\b/i.test(decision)) return "design";
  if (/\b(?:logo|branding assets?)\b/i.test(decision)) return "logo";
  if (/\b(?:content|images|descriptions|photos|assets)\b/i.test(decision)) return "content";
  if (/\b(?:acceptance|sign[- ]?off|definition of done)\b/i.test(decision)) return "acceptance";
  if (/\b(?:page structure|page list|which pages|required pages|site map|sitemap)\b/i.test(decision)) return "pages";
  return null;
}

function verified(source: string, requirement: ClassifiedRequirement): Anchor | null {
  const { quotation, start, end } = requirement;
  return quotation !== null && start !== null && end !== null &&
    matchesSourceQuotation(source, { start, end }, quotation) ? { quotation, start, end } : null;
}

const noEvidence = { quotation: null, start: null, end: null };

const implementationQuestions = [
  {
    topic: "notification delivery",
    decision: /\b(?:email|notification|alerts?)\b.*\b(?:delivery|service|provider|mechanism)\b|\b(?:delivery|provider|mechanism)\b.*\b(?:email|notifications?|alerts?)\b/i,
    evidence: /\b(?:send|deliver)\b.*\b(?:alerts?|notifications?)\b/i,
    answered: /\b(?:via|using|use|through|with)\s+(?:SMTP|SendGrid|mailgun|postmark|Amazon SES|SES)\b/gi,
    question: "Which service should deliver the alerts?",
    reason: "The alert feature is in scope and its delivery mechanism needs a decision.",
  },
  {
    topic: "detection criteria",
    decision: /\b(?:definition|criteria|threshold|rules)\b.*\b(?:suspicious|anomalous|detect|login)\b|\b(?:suspicious|anomalous|detection|login)\b.*\b(?:definition|criteria|threshold|rules)\b/i,
    evidence: /\bdetect\b.*\b(?:suspicious|anomalous|unusual)\b/i,
    answered: /\b(?:flag|alert|detect|suspicious)\b[^.!?;\r\n]{0,100}\b\d+\s+(?:failed\s+)?(?:login|sign-in|attempts?)\b/gi,
    question: "What criteria should the system use to identify suspicious or unusual events?",
    reason: "Detection is a confirmed feature and its criteria need a decision.",
  },
  {
    topic: "hosting",
    decision: /\b(?:hosting environment|hosting provider|deployment environment|deployment platform)\b/i,
    evidence: /\b(?:dashboard|website|app(?:lication)?|portal)\b/i,
    answered: /\b(?:host(?:ed)?|deploy(?:ed)?|run)\b[^.!?;\r\n]{0,80}\b(?:on|in|using)\s+(?!(?:a |an |the )?(?:cloud|environment|platform|TBD)\b)[a-z\d]/gi,
    question: "Where should this application be hosted?",
    reason: "The source requests an application and the hosting environment needs a decision.",
  },
];

export class QuestionGenerator {
  generateQuestions(result: Analysis, source: string): QuestionnaireResult {
    const context = questionContext(source);
    const questions = new Map<string, ClarificationQuestion>();
    const indexed = result.requirements.map((requirement) => ({ requirement, evidence: verified(source, requirement) }));
    const byId = new Map(indexed.map((item) => [item.requirement.id, item]));
    const evidenceIds = (anchor?: Anchor | null) => anchor ? indexed.flatMap(({ requirement, evidence }) =>
      evidence && evidence.start < anchor.end && anchor.start < evidence.end ? [requirement.id] : [],
    ) : [];

    const add = (key: string, draft: QuestionDraft, anchor: Anchor | null, ids: string[]) => {
      const existing = questions.get(key);
      const relatedIds = [...new Set([...(existing?.relatedIds ?? []), ...ids])];
      if (existing && priorityOrder[existing.priority] <= priorityOrder[draft.priority]) {
        existing.relatedIds = relatedIds;
        if (existing.quotation === null && anchor) Object.assign(existing, anchor);
      } else {
        questions.set(key, { ...draft, ...(anchor ?? noEvidence), id: existing?.id ?? randomUUID(), relatedIds });
      }
    };

    // Traverse open hints once and ask a single question for each connected group of comparable values.
    const seen = new Set<string>();
    let budgetConflict = false;
    for (const { requirement, evidence } of indexed) {
      if (seen.has(requirement.id) || requirement.conflictStatus !== "open" || !evidence || !requirement.unit) continue;
      const group = [];
      const pending = [requirement.id];
      for (const id of pending) {
        if (seen.has(id)) continue;
        const item = byId.get(id);
        if (!item?.evidence || item.requirement.conflictStatus !== "open" ||
            item.requirement.unit !== requirement.unit || item.requirement.normalizedValue === null) continue;
        seen.add(id);
        group.push(item);
        pending.push(...item.requirement.relatedIds);
      }
      const values = [...new Set(group.map(({ requirement }) => String(requirement.normalizedValue)))];
      if (values.length < 2) continue;
      const budget = requirement.category === "budget" || requirement.category === "monetary-constraint";
      budgetConflict ||= budget;
      const labels = new Intl.ListFormat("en", { type: "disjunction" }).format(values.slice(0, 8));
      add(`conflict:${requirement.id}`, {
        category: budget ? "budget" : "scope",
        priority: "blocker",
        question: requirement.unit === "pages" ? `How many pages should be in scope: ${labels}?`
          : `Which ${budget ? "budget amount" : "quantity"} should we use (${requirement.unit}): ${labels}?`,
        reason: "The source gives conflicting values for the same decision.",
        source: "conflict-hint",
      }, evidence, group.map(({ requirement }) => requirement.id));
    }

    const pageCount = indexed.find(({ requirement, evidence }) => evidence && requirement.unit === "pages")?.evidence ??
      anchors(source, /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:separate\s+)?pages?\b/gi)[0];
    const designWording = anchors(source, /\b(?:modern|professional|amazing)\b/gi)
      .find((anchor) => sourceContext(source, anchor) === "none");
    const active: Record<Topic, boolean> = {
      gateway: Boolean(context.payments) && !context.gateway,
      deadline: Boolean(context.deliverable || context.deadlineWording) && !context.deadline,
      budget: Boolean(context.deliverable || /\b(?:project budget|budget cap)\b/i.test(source)) && !context.budget && !budgetConflict,
      design: Boolean(designWording && context.deliverable) && !context.designSpecified,
      content: Boolean(context.commerce) && (!context.images || !context.copy),
      logo: Boolean(context.logoMention) && !context.logo,
      acceptance: Boolean(context.deliverable) && !context.acceptance,
      pages: Boolean(context.deliverable && pageCount) && !context.pagesNamed,
    };
    const topicAnchors: Record<Topic, Anchor | null | undefined> = {
      gateway: context.payments, deadline: context.deadlineWording, budget: null, design: designWording,
      content: context.commerce, logo: context.logoMention, acceptance: null, pages: pageCount,
    };

    for (const [topic, plan] of Object.entries(plans) as Array<[Topic, Omit<QuestionDraft, "source">]>) {
      if (!active[topic]) continue;
      const evidence = topicAnchors[topic] ?? null;
      const ids = [
        ...evidenceIds(evidence ?? context.deliverable),
        ...result.missingDecisions.flatMap((item) => item.id && decisionTopic(item.decision) === topic ? [item.id] : []),
      ];
      const question = topic === "deadline" && evidence ? `What delivery date should replace “${evidence.quotation}”?`
        : topic === "design" && evidence && evidence.quotation.toLowerCase() !== "modern"
          ? `What should “${evidence.quotation}” look like? Please share a reference or style guide.`
        : topic === "content" && (context.images || context.copy) ? `Who will supply the product ${context.images ? "descriptions" : "images"}?`
        : plan.question;
      const relatedRequirement = evidence && evidenceIds(evidence).length > 0;
      add(topic, { ...plan, question, source: relatedRequirement && ["deadline", "design"].includes(topic) ? "unclear-requirement" : "missing-decision" }, evidence, ids);
    }

    for (const plan of implementationQuestions) {
      const ids = result.missingDecisions.flatMap(({ id, decision }) => id && plan.decision.test(decision) ? [id] : []);
      if (ids.length === 0 || anchors(source, plan.answered).some((anchor) => isAsserted(source, anchor))) continue;
      const linked = indexed.find(({ requirement, evidence }) =>
        evidence && requirement.classification === "confirmed" &&
        (plan.topic === "hosting" ? requirement.category === "deliverable" : requirement.category === "functional-feature") &&
        plan.evidence.test(evidence.quotation));
      if (!linked?.evidence) continue;
      add(plan.topic, { category: "technical", priority: "high", question: plan.question, reason: plan.reason, source: "missing-decision" },
        linked.evidence, [linked.requirement.id, ...ids]);
    }

    for (const { requirement, evidence } of indexed) {
      if (!evidence || requirement.classification !== "unclear" || requirement.conflictStatus === "open") continue;
      const scope = sourceClause(source, evidence.start, evidence.end);
      if (sourceContext(source, evidence) === "conditional" &&
          /\b(?:approv\w*|budget permits|optional|budget allows)\b/i.test(scope)) {
        const feature = /\bSMS\b/i.test(scope) ? "SMS notifications" : "this conditional item";
        const approvalRecorded = feature === "SMS notifications" &&
          anchors(source, /\bSMS(?: notifications| alerts)? (?:is |are |has been )?approved\b/gi)
            .some((anchor) => isAsserted(source, anchor));
        if (approvalRecorded) continue;
        const question = /budget (?:permits|allows)/i.test(scope)
          ? `How much of the budget may be allocated to ${feature}?`
          : /\boptional\b/i.test(scope) ? `Should ${feature} be included in this release?`
          : `Can you confirm whether approval has been given for ${feature}?`;
        add(`conditional:${feature === "SMS notifications" ? question : scope.toLowerCase().trim()}`, {
          category: "feature", priority: "medium", question,
          reason: "The source leaves a human approval or spending decision open.", source: "unclear-requirement",
        }, evidence, [requirement.id]);
      }
      if (sourceContext(source, evidence) !== "none") continue;
      if (/\b(?:\d+\s*(?:ms|seconds?|users?)|WCAG|OWASP|ISO\s*\d+)\b/i.test(scope)) continue;
      for (const vague of anchors(evidence.quotation, /\b(?:fast|scalable|secure|user-friendly|high quality|simple)\b/gi)) {
        const term = vague.quotation.toLowerCase();
        const quote = { quotation: vague.quotation, start: evidence.start + vague.start, end: evidence.start + vague.end };
        add(`vague:${term}`, {
          category: "feature", priority: "medium",
          question: `What measurable target or example should define “${term}”?`,
          reason: "The source describes a quality without a measurable target.", source: "unclear-requirement",
        }, quote, [requirement.id]);
      }
    }

    const sorted = [...questions.values()].sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
    const plainText = sorted.length ? sorted.map((q, i) => `${i + 1}. [${q.priority.toUpperCase()}] ${q.question}`).join("\n")
      : "No clarification questions.";
    const degradedMode = result.metadata.degradedMode;
    return QuestionnaireResultSchema.parse({
      questions: sorted,
      plainText: degradedMode ? `Limited analysis: semantic extraction unavailable.\n\n${plainText}` : plainText,
      metadata: {
        totalQuestions: sorted.length,
        blockerCount: sorted.filter((q) => q.priority === "blocker").length,
        highCount: sorted.filter((q) => q.priority === "high").length,
        mediumCount: sorted.filter((q) => q.priority === "medium").length,
        lowCount: sorted.filter((q) => q.priority === "low").length,
        degradedMode,
      },
    });
  }
}
