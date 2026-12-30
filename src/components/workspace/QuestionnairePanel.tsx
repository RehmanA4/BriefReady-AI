"use client";

import { useState } from "react";
import { ArrowUpRight, Copy, MessagesSquare, Quote, TriangleAlert } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { priorityOrder, type QuestionnaireResult, type QuestionPriority } from "@/domains/clarification";
import type { ClassificationResult, ClassifiedRequirement } from "@/domains/classification";
import { matchesSourceQuotation } from "@/domains/offsets";

const priorityLabels = { blocker: "Blocker", high: "High", medium: "Medium", low: "Low" } satisfies Record<QuestionPriority, string>;
const priorityTones = { blocker: "destructive", high: "warning", medium: "info", low: "secondary" } satisfies Record<QuestionPriority, BadgeProps["variant"]>;
const priorities = (Object.keys(priorityLabels) as QuestionPriority[]).sort((a, b) => priorityOrder[a] - priorityOrder[b]);

interface QuestionnairePanelProps {
  questionnaire: QuestionnaireResult;
  requirements: ClassifiedRequirement[];
  missingDecisions: ClassificationResult["missingDecisions"];
  sourceText: string;
  evidenceInspectorId: string;
  onInspectRequirement: (requirement: ClassifiedRequirement) => void;
}

export function QuestionnairePanel({
  questionnaire,
  requirements,
  missingDecisions,
  sourceText,
  evidenceInspectorId,
  onInspectRequirement,
}: QuestionnairePanelProps) {
  const [filter, setFilter] = useState<QuestionPriority | "all">("all");
  const [copying, setCopying] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const { questions, plainText, metadata } = questionnaire;
  const counts = { blocker: 0, high: 0, medium: 0, low: 0 };
  for (const { priority } of questions) counts[priority] += 1;

  const visible = questions
    .filter(({ priority }) => filter === "all" || filter === priority)
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
  const requirementsById = new Map(requirements.map((requirement) => [requirement.id, requirement]));
  const decisionsById = new Map(missingDecisions.map((decision) => [decision.id, decision]));

  async function copy(text: string, label: string) {
    setCopying(true);
    setCopyStatus("");
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(`${label} copied.`);
    } catch {
      setCopyStatus(`Could not copy ${label.toLowerCase()}. Check clipboard access and try again.`);
    } finally {
      setCopying(false);
    }
  }

  return (
    <Card id="client-questionnaire" className="min-w-0 scroll-mt-20" role="region" aria-label="Client Questionnaire">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="workspace-icon"><MessagesSquare aria-hidden="true" size={18} /></span>
          <div>
            <CardTitle>Client Questionnaire</CardTitle>
            <p className="text-xs text-muted-foreground">Resolve open decisions in priority order.</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={questions.length === 0 || !plainText.trim() || copying}
          onClick={() => void copy(plainText, "Questionnaire")}
        >
          <Copy aria-hidden="true" size={15} /> Copy All Questions
        </Button>
      </CardHeader>

      <CardContent className="space-y-3.5">
        {metadata.degradedMode && (
          <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <TriangleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
            Limited analysis: semantic extraction was unavailable. Review the source for additional clarifications.
          </p>
        )}

        <div role="group" aria-label="Filter questions by priority" className="flex flex-wrap gap-0.5 rounded-lg border border-border bg-background/80 p-1">
          <button type="button" className="workspace-filter" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
            All ({questions.length})
          </button>
          {priorities.map((priority) => (
            <button
              key={priority}
              type="button"
              className="workspace-filter"
              aria-pressed={filter === priority}
              onClick={() => setFilter(priority)}
            >
              {priorityLabels[priority]} ({counts[priority]})
            </button>
          ))}
        </div>

        <p role="status" className={copyStatus ? "text-sm text-muted-foreground" : "sr-only"}>{copyStatus}</p>

        {questions.length === 0 ? (
          <div className="workspace-empty">
            <p className="font-medium">No clarification questions were identified.</p>
            <p className="mt-1 text-muted-foreground">Review the requirements and missing decisions before proceeding.</p>
          </div>
        ) : visible.length === 0 ? (
          <p role="status" className="workspace-empty">No {filter} priority questions.</p>
        ) : (
          <ol className="grid gap-3 xl:grid-cols-2" aria-label="Clarification questions">
            {visible.map((item) => {
              const ids = [...new Set(item.relatedIds)];
              const linkedRequirements = ids.flatMap((id) => requirementsById.get(id) ?? []);
              const linkedDecisions = ids.flatMap((id) => decisionsById.get(id) ?? []);
              const { quotation, start, end } = item;
              const hasQuotation = quotation !== null && start !== null && end !== null &&
                matchesSourceQuotation(sourceText, { start, end }, quotation);

              return (
                <li key={item.id} className="min-w-0 space-y-3 rounded-lg border border-border p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={priorityTones[item.priority]}>
                      {priorityLabels[item.priority]}
                    </Badge>
                    <Button type="button" size="sm" variant="ghost" className="text-xs" disabled={copying} onClick={() => void copy(item.question, "Question")}>
                      <Copy aria-hidden="true" size={14} /> Copy Question
                    </Button>
                  </div>

                  <h4 className="text-sm font-semibold [overflow-wrap:anywhere]">{item.question}</h4>
                  <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                    <span className="font-medium text-foreground">Why clarification is needed</span>{" "}{item.reason}
                  </p>

                  {hasQuotation && (
                    <div className="rounded-lg border border-indigo-100 bg-accent/65 px-3 py-2">
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-accent-foreground"><Quote aria-hidden="true" size={13} /> Source quotation</p>
                      <blockquote className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{quotation}</blockquote>
                    </div>
                  )}

                  {linkedRequirements.length > 0 && (
                    <div className="border-t border-border pt-2.5">
                      <p className="text-xs font-semibold text-muted-foreground">Linked requirements</p>
                      <ul className="mt-1 space-y-1">
                        {linkedRequirements.map((requirement) => (
                          <li key={requirement.id}>
                            <Button
                              type="button"
                              variant="link"
                              className="h-auto justify-start whitespace-normal p-0 text-left text-sm [overflow-wrap:anywhere]"
                              aria-controls={evidenceInspectorId}
                              onClick={() => onInspectRequirement(requirement)}
                            >
                              <ArrowUpRight aria-hidden="true" size={14} /> Inspect evidence for {requirement.description}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {linkedDecisions.length > 0 && (
                    <div className="border-t border-border pt-2.5">
                      <p className="text-xs font-semibold text-muted-foreground">Linked missing decisions</p>
                      <ul className="mt-1 space-y-2 text-sm [overflow-wrap:anywhere]">
                        {linkedDecisions.map((decision) => (
                          <li key={decision.id}>
                            <p>{decision.decision}</p>
                            <p className="text-muted-foreground">{decision.whyRequired}</p>
                            <p className="text-xs text-muted-foreground">No source quotation for this missing decision.</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
