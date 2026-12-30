"use client";

import { useEffect, useRef } from "react";
import { CircleCheck, ScanSearch, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { type ClassifiedRequirement } from "@/domains/classification";
import { matchesSourceQuotation } from "@/domains/offsets";
import { cn } from "@/lib/utils";

interface EvidenceInspectorProps {
  sourceText: string;
  selectedRequirement: ClassifiedRequirement | null;
}

function highlightSpan(source: string, start: number, end: number, quotation: string) {
  if (!matchesSourceQuotation(source, { start, end }, quotation)) return null;
  return { before: source.slice(0, start), highlighted: source.slice(start, end), after: source.slice(end) };
}

export function EvidenceInspector({ sourceText, selectedRequirement }: EvidenceInspectorProps) {
  const sourcePanel = useRef<HTMLPreElement>(null);
  const highlight = useRef<HTMLElement>(null);
  const { quotation, start, end, description } = selectedRequirement ?? {};
  const hasSpan = Boolean(quotation && start != null && end != null);
  const span = quotation && start != null && end != null ? highlightSpan(sourceText, start, end, quotation) : null;

  useEffect(() => {
    const panel = sourcePanel.current;
    const mark = highlight.current;
    if (panel && mark) panel.scrollTop = Math.max(0, mark.offsetTop - panel.clientHeight / 3);
  }, [selectedRequirement]);

  return (
    <Card>
      <CardHeader className="flex-row items-center gap-3">
        <span className="workspace-icon"><ScanSearch aria-hidden="true" size={18} /></span>
        <div>
          <CardTitle>Evidence Inspector</CardTitle>
          <p className="text-xs text-muted-foreground">Original text and exact quotation</p>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!selectedRequirement ? (
          <p className="workspace-empty">Select a requirement to highlight its quotation in the client request.</p>
        ) : (
          <>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Selected requirement</p>
              <p className="text-sm font-semibold [overflow-wrap:anywhere]">{description}</p>
            </div>
            {span ? (
              <>
                <p className="flex items-start gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs leading-relaxed text-emerald-900">
                  <CircleCheck aria-hidden="true" size={15} className="mt-0.5 shrink-0" />
                  Source quotation verified at UTF-16 offsets [{start}, {end}).
                </p>
                <div className="rounded-lg border border-border bg-background">
                  <p className="border-b border-border px-3 py-2 text-xs font-semibold text-muted-foreground">Client request</p>
                  <pre ref={sourcePanel} tabIndex={0} aria-label="Original request with highlighted evidence" className="relative max-h-64 overflow-auto whitespace-pre-wrap rounded-b-lg px-3 py-3 font-mono text-[0.78rem] leading-6 text-foreground [overflow-wrap:anywhere]">
                    {span.before}<mark ref={highlight} className="rounded-sm bg-indigo-200 text-indigo-950 box-decoration-clone px-0.5">{span.highlighted}</mark>{span.after}
                  </pre>
                </div>
              </>
            ) : (
              <>
                <p className={cn("flex items-start gap-2 rounded-lg border p-3 text-xs leading-relaxed", hasSpan ? "border-rose-200 bg-rose-50 text-rose-900" : "border-amber-200 bg-amber-50 text-amber-900")}>
                  <TriangleAlert aria-hidden="true" size={15} className="mt-0.5 shrink-0" />
                  {hasSpan ? "Source quotation could not be verified against the original text at the given offsets." : "No source quotation is available for this requirement. It may be a model interpretation without direct evidence."}
                </p>
                {hasSpan && <p className="text-sm italic [overflow-wrap:anywhere]">Claimed quotation “{quotation}”</p>}
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
