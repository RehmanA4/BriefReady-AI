"use client";

import { useId, useState } from "react";
import { Eraser, HardDrive, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { useLocalWorkspace } from "@/lib/use-local-workspace";

type Action = "clear" | "delete" | "disable";

export function LocalWorkspaceSettings({ storage, onClear }: {
  storage: ReturnType<typeof useLocalWorkspace>;
  onClear: () => void;
}) {
  const { status, managing, enable, remove } = storage;
  const [confirmation, setConfirmation] = useState<Action | null>(null);
  const privacyId = useId();
  const enabled = status.sessionId !== null;
  const checking = status.phase === "checking";
  const unavailable = status.phase === "unavailable";
  const disabled = checking || managing || confirmation !== null;
  const messages = {
    checking: "Checking for a saved workspace…",
    off: "Local saving is off.",
    saving: "Saving workspace…",
    saved: "Workspace saved on this device.",
    error: "Local storage action failed.",
    unavailable: "Local storage is unavailable.",
  };

  async function confirm() {
    setConfirmation(null);
    if (confirmation === "clear") onClear();
    if (confirmation === "delete" || confirmation === "disable" || status.hasRecord) await remove();
  }

  return (
    <Card id="local-workspace" className="scroll-mt-20" tabIndex={-1} role="region" aria-label="Local Workspace">
      <CardHeader className="flex-row items-center gap-3">
        <span className="workspace-icon bg-muted text-muted-foreground"><HardDrive aria-hidden="true" size={17} /></span>
        <CardTitle>Local Workspace</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border bg-background/70 px-3 py-2 text-sm font-semibold">
          Save Workspace on This Device
          <input
            type="checkbox"
            className="relative h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full border border-input bg-slate-300 before:absolute before:top-[2px] before:left-[2px] before:size-3.5 before:rounded-full before:bg-white before:shadow-sm checked:border-primary checked:bg-primary checked:before:translate-x-4 disabled:cursor-not-allowed disabled:opacity-55 motion-safe:transition-colors"
            checked={enabled}
            disabled={disabled || (!enabled && (status.hasRecord || unavailable))}
            aria-describedby={privacyId}
            onChange={() => enabled ? setConfirmation("disable") : void enable()}
          />
        </label>
        <p id={privacyId} className="text-xs leading-relaxed text-muted-foreground">
          The app does not encrypt saved data. Others using this browser profile may be able to access it. Keep credentials and sensitive information out. Analyze sends text to the external provider even when saving is off.
        </p>
        <div role="status" className="space-y-1 text-xs leading-relaxed">
          <p className={cn("flex items-center gap-2 font-medium", status.phase === "error" ? "text-rose-800" : "text-muted-foreground")}>
            <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", enabled && status.phase === "saved" ? "bg-emerald-600" : status.phase === "error" ? "bg-rose-600" : "bg-slate-400")} />
            {managing ? "Updating local storage…" : status.message ?? messages[status.phase]}
          </p>
          {status.savedAt && <p className="text-muted-foreground">Last saved <time dateTime={status.savedAt}>{new Date(status.savedAt).toLocaleString()}</time></p>}
        </div>
        <div className="flex flex-wrap gap-1 border-t border-border pt-2">
          <Button type="button" variant="ghost" size="sm" className="text-xs" disabled={disabled} onClick={() => setConfirmation("clear")}><Eraser aria-hidden="true" size={14} /> Clear Workspace</Button>
          <Button type="button" variant="ghost" size="sm" className="text-xs text-rose-800" disabled={disabled || !status.hasRecord} onClick={() => setConfirmation("delete")}><Trash2 aria-hidden="true" size={14} /> Delete Saved Local Data</Button>
        </div>
        {confirmation && (
          <div role="group" aria-label="Confirm workspace action" className="space-y-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm leading-relaxed text-rose-900">
            <p>{confirmation === "clear" && unavailable
              ? "Clear the workspace in this tab? Saved data cannot be accessed while local storage is unavailable."
              : confirmation === "clear"
                ? "Clear this workspace and remove any saved copy on this device? Local saving will be turned off."
                : "Remove the saved copy on this device and turn off local saving? This tab will keep its current workspace until it is cleared or closed."}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="destructive" onClick={() => void confirm()}>
                {confirmation === "clear" ? "Confirm Clear" : confirmation === "disable" ? "Confirm Turn Off" : "Confirm Delete"}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setConfirmation(null)}>Cancel</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
