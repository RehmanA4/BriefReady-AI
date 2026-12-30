"use client";

import { useId, useMemo, useRef, useState } from "react";
import { ClipboardList, ListChecks, MessagesSquare } from "lucide-react";
import { AnalysisSummary } from "./AnalysisSummary";
import { ClassificationBoard } from "./ClassificationBoard";
import { BriefStudio } from "./BriefStudio";
import { DeliverablesChecklist } from "./DeliverablesChecklist";
import { EvidenceInspector } from "./EvidenceInspector";
import { MissingDecisionsList } from "./MissingDecisionsList";
import { QuestionnairePanel } from "./QuestionnairePanel";
import type { ClassificationResult } from "@/domains/classification";
import type { WorkspaceAnalysis } from "@/lib/workspace-record";
import { generateBrief } from "@/modules/generation/brief";

interface AnalysisResultsProps {
  snapshot: WorkspaceAnalysis;
  onOutputsChange: (change: Partial<Pick<WorkspaceAnalysis, "editedBrief" | "checkedIds">>) => void;
}

export function AnalysisResults({ snapshot, onOutputsChange }: AnalysisResultsProps) {
  const { result, source: sourceText, generatedBrief, editedBrief, checkedIds } = snapshot;
  const [selectedRequirement, setSelectedRequirement] = useState<
    ClassificationResult["requirements"][number] | null
  >(null);
  const inspectorId = useId();
  const inspectorRef = useRef<HTMLDivElement>(null);
  const brief = useMemo(() => generateBrief(result, sourceText), [result, sourceText]);
  const confirmedCount = result.requirements.filter(({ classification }) => classification === "confirmed").length;

  function inspectRequirement(requirement: ClassificationResult["requirements"][number]) {
    setSelectedRequirement(requirement);
    inspectorRef.current?.focus();
  }

  return (
    <section aria-labelledby="analysis-heading" className="min-w-0 space-y-4">
      <AnalysisSummary
        confirmedCount={confirmedCount}
        unclearCount={result.requirements.length - confirmedCount}
        missingCount={result.missingDecisions.length}
        totalCandidates={result.requirements.length}
        degradedMode={result.metadata.degradedMode}
        mode={result.metadata.sourceMode}
      />
      <nav aria-label="Jump to results" className="grid grid-cols-3 gap-0.5 rounded-lg border border-border bg-card p-1 text-xs font-semibold text-muted-foreground sm:flex sm:flex-wrap sm:gap-1">
        <a href="#review" className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md px-1 text-center hover:bg-accent hover:text-accent-foreground sm:min-h-9 sm:px-2.5"><ListChecks aria-hidden="true" size={15} className="hidden sm:block" /> Requirements</a>
        <a href="#brief-studio" className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md px-1 text-center hover:bg-accent hover:text-accent-foreground sm:min-h-9 sm:px-2.5"><ClipboardList aria-hidden="true" size={15} className="hidden sm:block" /> Brief &amp; checklist</a>
        <a href="#client-questionnaire" className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md px-1 text-center hover:bg-accent hover:text-accent-foreground sm:min-h-9 sm:px-2.5"><MessagesSquare aria-hidden="true" size={15} className="hidden sm:block" /> Questionnaire</a>
      </nav>
      <div id="review" className="grid scroll-mt-20 items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <ClassificationBoard
          requirements={result.requirements}
          sourceText={sourceText}
          selectedRequirement={selectedRequirement}
          onSelectRequirement={inspectRequirement}
        />
        <div className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-20">
          <div ref={inspectorRef} id={inspectorId} tabIndex={-1} role="region" aria-label="Evidence Inspector"
            className="scroll-mt-24 rounded-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2">
            <EvidenceInspector sourceText={sourceText} selectedRequirement={selectedRequirement} />
          </div>
          <MissingDecisionsList missingDecisions={result.missingDecisions} />
        </div>
      </div>
      <div id="brief-studio" className="grid scroll-mt-20 items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <BriefStudio
          draft={generatedBrief}
          editedBrief={editedBrief}
          onEdit={(text) => onOutputsChange({ editedBrief: text })}
          degradedMode={result.metadata.degradedMode}
        />
        <DeliverablesChecklist
          deliverables={brief.deliverables}
          checkedIds={checkedIds}
          onCheckedChange={(ids) => onOutputsChange({ checkedIds: ids })}
        />
      </div>
      <QuestionnairePanel
        questionnaire={result.questionnaire}
        requirements={result.requirements}
        missingDecisions={result.missingDecisions}
        sourceText={sourceText}
        evidenceInspectorId={inspectorId}
        onInspectRequirement={inspectRequirement}
      />
    </section>
  );
}
