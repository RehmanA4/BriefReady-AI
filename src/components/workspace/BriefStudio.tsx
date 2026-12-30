"use client";

import { useId, useState } from "react";
import { Copy, FilePenLine, Pencil, RotateCcw } from "lucide-react";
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
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="workspace-icon"><FilePenLine aria-hidden="true" size={18} /></span>
          <div>
            <CardTitle>Brief Studio</CardTitle>
            <p className="text-xs text-muted-foreground">Refine the draft before sharing.</p>
          </div>
        </div>
        {degradedMode && (
          <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900">
            Degraded mode — deterministic-only
          </span>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="min-w-0 rounded-lg border border-input bg-background/70 focus-within:border-primary">
          <div className="flex flex-wrap items-center justify-between gap-1 border-b border-border px-3 py-2">
            <label htmlFor={fieldId} className="text-xs font-semibold text-foreground">Project brief</label>
            {isDirty && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-900">
                <Pencil aria-hidden="true" size={12} /> Manually edited
              </span>
            )}
          </div>
          <textarea
            id={fieldId}
            className="block min-h-72 w-full resize-y rounded-b-lg px-3.5 py-3 font-mono text-xs leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed"
            value={briefText}
            onChange={handleTextChange}
            disabled={!draft}
            placeholder="No content available for brief generation."
            spellCheck={false}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleCopy}
            disabled={!briefText || briefText.trim().length === 0}
          >
            <Copy aria-hidden="true" size={15} /> Copy Brief
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleReset}
            disabled={!isDirty}
          >
            <RotateCcw aria-hidden="true" size={15} /> Reset to Generated Draft
          </Button>
        </div>
        <p role="status" className={copyStatus ? "text-xs text-muted-foreground" : "sr-only"}>{copyStatus}</p>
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
