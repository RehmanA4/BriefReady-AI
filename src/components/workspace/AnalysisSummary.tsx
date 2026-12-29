"use client";

import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
import { CardTitle } from "@/components/ui/card";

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
  return (
    <Card className="flex-1">
      <CardHeader>
        <CardTitle className="text-lg">Analysis Summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Confirmed</span>
          <span className="font-medium">
            {confirmedCount}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Unclear</span>
          <span className="font-medium">{unclearCount}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Missing Decisions</span>
          <span className="font-medium">{missingCount}</span>
        </div>
        <div className="flex items-center justify-between text-sm border-t pt-2">
          <span className="text-muted-foreground">Total Candidates</span>
          <span className="font-medium">{totalCandidates}</span>
        </div>
        {degradedMode && (
          <div className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900" role="status">
            <span className="font-semibold">Limited analysis.</span>{" "}
            {mode === "degraded-deterministic-only" ? "Showing deterministic results only." : "Full semantic analysis was unavailable."}{" "}
            Review the source before relying on the results.
          </div>
        )}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Mode:</span>
          <span className="font-medium">{mode}</span>
        </div>
      </CardContent>
    </Card>
  );
}
