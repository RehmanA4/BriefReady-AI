"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
import { CardTitle } from "@/components/ui/card";
import { useState } from "react";
import type { Deliverable } from "@/modules/generation/brief";

interface DeliverablesChecklistProps {
  deliverables: Deliverable[];
  checkedIds: string[];
  onCheckedChange: (ids: string[]) => void;
}

export function DeliverablesChecklist({ deliverables, checkedIds, onCheckedChange }: DeliverablesChecklistProps) {
  const [copyStatus, setCopyStatus] = useState("");

  const isChecked = (id: string) => checkedIds.includes(id);

  const toggleItem = (id: string) => {
    setCopyStatus("");
    onCheckedChange(isChecked(id) ? checkedIds.filter((checked) => checked !== id) : [...checkedIds, id]);
  };

  const checkedCount = deliverables.filter((r) => isChecked(r.id)).length;

  const handleCopy = async () => {
    const lines = deliverables
      .map((r) => {
        const checked = isChecked(r.id) ? "[x]" : "[ ]";
        return `${checked} ${r.text}`;
      })
      .join("\n");
    try {
      await navigator.clipboard.writeText(lines);
      setCopyStatus("Checklist copied.");
    } catch {
      setCopyStatus("Could not copy the checklist. Try again with clipboard access enabled.");
    }
  };

  return (
    <Card className="min-w-0" role="region" aria-label="Deliverables Checklist">
      <CardHeader>
        <CardTitle className="text-lg">Deliverables Checklist</CardTitle>
      </CardHeader>
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-medium text-muted-foreground">
            {checkedCount} of {deliverables.length} deliverables
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            disabled={deliverables.length === 0}
          >
            Copy Checklist
          </Button>
        </div>
        {deliverables.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <p>No confirmed deliverables found.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {deliverables.map((req) => (
              <label
                key={req.id}
                className="flex items-start gap-2 p-2 rounded-lg border border-border bg-background hover:bg-accent/50 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={isChecked(req.id)}
                  onChange={() => toggleItem(req.id)}
                  className="mt-1 shrink-0"
                  aria-label={req.text}
                />
                <div className="flex-1">
                  <p className="text-sm">
                    {isChecked(req.id) ? (
                      <span className="line-through text-muted-foreground">
                        {req.text}
                      </span>
                    ) : (
                      req.text
                    )}
                  </p>
                  {req.quotation && (
                    <p className="text-xs text-muted-foreground mt-1">
                      &quot;{req.quotation}&quot;
                    </p>
                  )}
                </div>
              </label>
            ))}
          </div>
        )}
        <p role="status" className="text-sm text-muted-foreground">{copyStatus}</p>
      </CardContent>
    </Card>
  );
}
