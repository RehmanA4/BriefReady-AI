"use client";

import { CircleHelp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MissingDecisionInput } from "@/domains/classification";

interface MissingDecisionsListProps {
  missingDecisions: MissingDecisionInput[];
}

export function MissingDecisionsList({ missingDecisions }: MissingDecisionsListProps) {
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-3">
        <span className="workspace-icon bg-rose-50 text-rose-800"><CircleHelp aria-hidden="true" size={18} /></span>
        <CardTitle>Missing Decisions</CardTitle>
      </CardHeader>
      <CardContent>
        {missingDecisions.length === 0 ? (
          <p className="workspace-empty">No missing decisions identified.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-background/60">
            {missingDecisions.map((decision, index) => (
              <li key={decision.id ?? index} className="p-3 [overflow-wrap:anywhere]">
                <p className="text-sm font-semibold">{decision.decision}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{decision.whyRequired}</p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
