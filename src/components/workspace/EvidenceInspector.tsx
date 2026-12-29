"use client";

import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
import { CardTitle } from "@/components/ui/card";
import { type ClassifiedRequirement } from "@/domains/classification";
import { matchesSourceQuotation } from "@/domains/offsets";

interface EvidenceInspectorProps {
  sourceText: string;
  selectedRequirement: ClassifiedRequirement | null;
}

function highlightSpan(source: string, start: number, end: number, quotation: string): {
  before: string;
  highlighted: string;
  after: string;
} | null {
  const matches = matchesSourceQuotation(source, { start, end }, quotation);
  if (!matches) return null;
  const before = source.slice(0, start);
  const highlighted = source.slice(start, end);
  const after = source.slice(end);
  return { before, highlighted, after };
}

export function EvidenceInspector({ sourceText, selectedRequirement }: EvidenceInspectorProps) {
  if (!selectedRequirement) {
    return (
      <Card className="flex-1">
        <CardHeader>
          <CardTitle className="text-lg">Evidence Inspector</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center h-full text-muted-foreground">
          <p>Select a requirement to view its source evidence.</p>
        </CardContent>
      </Card>
    );
  }

  const { quotation, start, end, description } = selectedRequirement;

  if (!quotation || start === null || end === null) {
    return (
      <Card className="flex-1">
        <CardHeader>
          <CardTitle className="text-lg">Evidence Inspector</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-100">
            <span className="text-amber-600 shrink-0">⚠</span>
            <span className="text-sm text-amber-800">
              No source quotation available for this requirement. It may be a
              model interpretation without direct source evidence.
            </span>
          </div>
          <div className="mt-4">
            <span className="text-xs text-muted-foreground block mb-1">Requirement:</span>
            <p className="text-sm">{description}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const spanResult = highlightSpan(sourceText, start, end, quotation);

  if (!spanResult) {
    return (
      <Card className="flex-1">
        <CardHeader>
          <CardTitle className="text-lg">Evidence Inspector</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-100">
            <span className="text-red-600 shrink-0">⚠</span>
            <span className="text-sm text-red-700">
              Source quotation could not be verified against the original text
              at the given offsets. The quotation may not match exactly.
            </span>
          </div>
          <div className="mt-4">
            <span className="text-xs text-muted-foreground block mb-1">Claimed quotation:</span>
            <p className="text-sm italic">{quotation}</p>
          </div>
          <div className="mt-4">
            <span className="text-xs text-muted-foreground block mb-1">Requirement:</span>
            <p className="text-sm">{description}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { before, highlighted, after } = spanResult;

  return (
    <Card className="flex-1">
      <CardHeader>
        <CardTitle className="text-lg">Evidence Inspector</CardTitle>
      </CardHeader>
      <CardContent className="p-4">
        <div className="flex items-start gap-2 p-3 rounded-lg bg-green-50 border border-green-100 mb-4">
          <span className="text-green-600 shrink-0">✓</span>
          <span className="text-sm text-green-800">
            Source quotation verified at UTF-16 offsets [{start}, {end}).
          </span>
        </div>
        <div className="relative">
          <pre className="whitespace-pre-wrap rounded border border-border bg-muted/50 p-3 font-mono text-sm [overflow-wrap:anywhere]">
            {before}
            <mark className="bg-yellow-200 border border-yellow-400/50 px-0.5 rounded">{highlighted}</mark>
            {after}
          </pre>
        </div>
        <div className="mt-4">
          <span className="text-xs text-muted-foreground block mb-1">Requirement description:</span>
          <p className="text-sm">{description}</p>
        </div>
      </CardContent>
    </Card>
  );
}
