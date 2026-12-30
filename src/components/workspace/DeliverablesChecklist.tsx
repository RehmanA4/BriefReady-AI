"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
import { CardTitle } from "@/components/ui/card";
import { useState } from "react";
import { ClipboardCheck, Copy } from "lucide-react";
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
      <CardHeader className="flex-row items-center gap-3">
        <span className="workspace-icon"><ClipboardCheck aria-hidden="true" size={18} /></span>
        <div>
          <CardTitle>Deliverables Checklist</CardTitle>
          <p className="text-xs text-muted-foreground">Confirmed work for handoff</p>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-lg border border-border bg-background/70 px-3 py-2 text-xs font-semibold tabular-nums text-muted-foreground">
          {checkedCount} of {deliverables.length} deliverables
        </div>
        {deliverables.length === 0 ? (
          <p className="workspace-empty">No confirmed deliverables found.</p>
        ) : (
          <div className="space-y-2">
            {deliverables.map((req) => (
              <label
                key={req.id}
                className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border p-3 hover:bg-accent/50 motion-safe:transition-colors"
              >
                <input
                  type="checkbox"
                  checked={isChecked(req.id)}
                  onChange={() => toggleItem(req.id)}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                  aria-label={req.text}
                />
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <p className="text-sm font-semibold">
                    {isChecked(req.id) ? (
                      <span className="line-through text-muted-foreground">
                        {req.text}
                      </span>
                    ) : (
                      req.text
                    )}
                  </p>
                  {req.quotation && (
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      &quot;{req.quotation}&quot;
                    </p>
                  )}
                </div>
              </label>
            ))}
          </div>
        )}
        <Button type="button" variant="outline" size="sm" onClick={handleCopy} disabled={deliverables.length === 0}>
          <Copy aria-hidden="true" size={15} /> Copy Checklist
        </Button>
        <p role="status" className={copyStatus ? "text-xs text-muted-foreground" : "sr-only"}>{copyStatus}</p>
      </CardContent>
    </Card>
  );
}
