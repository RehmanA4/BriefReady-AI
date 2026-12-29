"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
import { CardTitle } from "@/components/ui/card";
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
    <Card className="min-w-0 flex-1">
      <CardHeader>
        <CardTitle className="text-lg">Analysis Results</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 px-3 sm:px-6">
        <AnalysisSummary
          confirmedCount={confirmedCount}
          unclearCount={result.requirements.length - confirmedCount}
          missingCount={result.missingDecisions.length}
          totalCandidates={result.requirements.length}
          degradedMode={result.metadata.degradedMode}
          mode={result.metadata.sourceMode}
        />
        <div className="grid gap-4 2xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <ClassificationBoard
            requirements={result.requirements}
            sourceText={sourceText}
            selectedRequirement={selectedRequirement}
            onSelectRequirement={inspectRequirement}
          />
          <div className="flex min-w-0 flex-col gap-4">
            <div ref={inspectorRef} id={inspectorId} tabIndex={-1} role="region" aria-label="Evidence Inspector"
              className="scroll-mt-24 rounded-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2">
              <EvidenceInspector sourceText={sourceText} selectedRequirement={selectedRequirement} />
            </div>
            <MissingDecisionsList missingDecisions={result.missingDecisions} />
          </div>
        </div>
        <QuestionnairePanel
          questionnaire={result.questionnaire}
          requirements={result.requirements}
          missingDecisions={result.missingDecisions}
          sourceText={sourceText}
          evidenceInspectorId={inspectorId}
          onInspectRequirement={inspectRequirement}
        />
        <div className="grid gap-4 2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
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
      </CardContent>
    </Card>
  );
}
