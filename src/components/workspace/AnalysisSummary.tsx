"use client";

import { BadgeCheck, CircleHelp, ClipboardList, Layers, ListTodo, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface AnalysisSummaryProps {
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  totalCandidates: number;
  degradedMode: boolean;
  mode: string;
}

export function AnalysisSummary({
  confirmedCount,
  unclearCount,
  missingCount,
  totalCandidates,
  degradedMode,
  mode,
}: AnalysisSummaryProps) {
  const stats = [
    { label: "Confirmed", count: confirmedCount, icon: BadgeCheck, tone: "border-emerald-100 bg-emerald-50/75 text-emerald-900" },
    { label: "Unclear", count: unclearCount, icon: CircleHelp, tone: "border-amber-100 bg-amber-50/75 text-amber-900" },
    { label: "Missing Decisions", count: missingCount, icon: ListTodo, tone: "border-rose-100 bg-rose-50/75 text-rose-900" },
    { label: "Total Candidates", count: totalCandidates, icon: ClipboardList, tone: "border-border bg-background text-foreground" },
  ];
  const label = degradedMode ? "Limited analysis" : mode === "hybrid" ? "Hybrid analysis" : "Semantic analysis";

  return (
    <Card>
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="workspace-icon"><Layers aria-hidden="true" size={18} /></span>
          <div>
            <h2 id="analysis-heading" className="font-semibold tracking-tight">Analysis Results</h2>
            <p className="text-xs text-muted-foreground">Scope and open decisions</p>
          </div>
        </div>
        <Badge variant={degradedMode ? "warning" : "default"}>
          {degradedMode ? <TriangleAlert aria-hidden="true" size={13} /> : <span aria-hidden="true" className="size-1.5 rounded-full bg-indigo-600" />}
          {label}
        </Badge>
      </header>
      <CardContent className="space-y-3">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
          {stats.map(({ label, count, icon: Icon, tone }) => (
            <div key={label} className={`flex min-w-0 flex-col gap-2 rounded-lg border p-2.5 sm:p-3 ${tone}`}>
              <dt className="flex items-center gap-1.5 text-xs leading-tight font-semibold">
                <Icon aria-hidden="true" size={15} className="shrink-0" /> {label}
              </dt>
              <dd className="text-[1.6rem] leading-none font-semibold tracking-tight tabular-nums">{count}</dd>
            </div>
          ))}
        </dl>
        {degradedMode && (
          <div className="flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
            <TriangleAlert aria-hidden="true" size={17} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">{mode === "degraded-deterministic-only" ? "Showing deterministic results only." : "Full semantic analysis was unavailable."}</p>
              <p className="mt-0.5 text-xs leading-relaxed">Review the source before relying on the results.</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
