"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
import { CardTitle } from "@/components/ui/card";

interface BriefStudioProps {
  draft: string;
  editedBrief: string | null;
  onEdit: (text: string | null) => void;
  degradedMode: boolean;
}

export function BriefStudio({ draft, editedBrief, onEdit, degradedMode }: BriefStudioProps) {
  const fieldId = useId();
  const briefText = editedBrief ?? draft;
  const isDirty = briefText !== draft;
  const [resetConfirm, setResetConfirm] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    onEdit(next === draft ? null : next);
    setCopyStatus("");
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(briefText);
      setCopyStatus("Brief copied.");
    } catch {
      setCopyStatus("Could not copy the brief. Select the text to copy it manually.");
    }
  };

  const handleReset = () => {
    setResetConfirm(true);
  };

  const handleConfirmReset = () => {
    onEdit(null);
    setCopyStatus("");
    setResetConfirm(false);
  };

  const handleCancelReset = () => {
    setResetConfirm(false);
  };

  return (
    <Card className="min-w-0" role="region" aria-label="Brief Studio">
      <CardHeader className="flex flex-row items-start justify-between">
        <CardTitle className="text-lg">Brief Studio</CardTitle>
        {degradedMode && (
          <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900">
            Degraded mode — deterministic-only
          </span>
        )}
      </CardHeader>
      <CardContent className="p-4 flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor={fieldId} className="text-xs text-muted-foreground font-medium">
            Project brief
          </label>
          <textarea
            id={fieldId}
            className="flex-1 min-h-[400px] rounded-lg border border-input bg-background px-4 py-3 text-sm font-mono ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            value={briefText}
            onChange={handleTextChange}
            disabled={!draft}
            placeholder="No content available for brief generation."
            spellCheck={false}
          />
        </div>
        <div className="flex flex-col flex-wrap gap-3 sm:flex-row">
          {isDirty && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-100 bg-amber-50 px-2 py-1 text-xs text-amber-900">
              <span aria-hidden="true" className="shrink-0">⚠</span>
              <span>Manually edited</span>
            </div>
          )}
          <Button
            variant="outline"
            onClick={handleCopy}
            disabled={!briefText || briefText.trim().length === 0}
            className="w-full sm:w-auto"
          >
            Copy Brief
          </Button>
          <Button
            variant="destructive"
            onClick={handleReset}
            disabled={!isDirty}
            className="w-full sm:w-auto"
          >
            Reset to Generated Draft
          </Button>
        </div>
        <p role="status" className="text-sm text-muted-foreground">{copyStatus}</p>
        {resetConfirm && (
          <div className="flex flex-col gap-2 p-3 rounded-lg bg-red-50 border border-red-100">
            <div className="text-sm text-red-700 font-medium">
              Reset to generated draft?
            </div>
            <div className="flex gap-2">
              <Button variant="destructive" onClick={handleConfirmReset} size="sm">
                Confirm Reset
              </Button>
              <Button variant="outline" onClick={handleCancelReset} size="sm">
                Cancel
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
