"use client";

import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
import { CardTitle } from "@/components/ui/card";
import type { MissingDecisionInput } from "@/domains/classification";

interface MissingDecisionsListProps {
  missingDecisions: MissingDecisionInput[];
}

export function MissingDecisionsList({ missingDecisions }: MissingDecisionsListProps) {
  if (missingDecisions.length === 0) {
    return (
      <Card className="flex-1">
        <CardHeader>
          <CardTitle className="text-lg">Missing Decisions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center h-full text-muted-foreground">
          <p>No missing decisions identified.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="flex-1">
      <CardHeader>
        <CardTitle className="text-lg">Missing Decisions</CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-4">
        {missingDecisions.map((decision, index) => (
          <div key={decision.id ?? index} className="rounded-lg border border-border bg-background p-3 [overflow-wrap:anywhere]">
            <div className="flex items-start gap-2">
              <span className="text-red-600 shrink-0">⚠</span>
              <div>
                <p className="text-sm font-medium">{decision.decision}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {decision.whyRequired}
                </p>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
