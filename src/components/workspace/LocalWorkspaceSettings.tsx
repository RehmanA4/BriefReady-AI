"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <Card role="region" aria-label="Local Workspace">
      <CardHeader>
        <CardTitle className="text-lg">Local Workspace</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-4 sm:px-6">
        <label className="flex items-start gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="mt-0.5 size-4 shrink-0 accent-primary"
            checked={enabled}
            disabled={disabled || (!enabled && (status.hasRecord || unavailable))}
            aria-describedby={privacyId}
            onChange={() => enabled ? setConfirmation("disable") : void enable()}
          />
          Save Workspace on This Device
        </label>
        <p id={privacyId} className="text-sm text-muted-foreground">
          This browser storage has no application encryption. Anyone using the same browser profile may be able to access the saved workspace.
          Do not include credentials or sensitive information. When you select Analyze, the request is sent to an external AI provider regardless of this setting.
        </p>
        <div role="status" className="space-y-1 text-sm">
          <p>{managing ? "Updating local storage…" : status.message ?? messages[status.phase]}</p>
          {status.savedAt && <p className="text-muted-foreground">Last saved <time dateTime={status.savedAt}>{new Date(status.savedAt).toLocaleString()}</time></p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => setConfirmation("clear")}>Clear Workspace</Button>
          <Button type="button" variant="outline" size="sm" disabled={disabled || !status.hasRecord} onClick={() => setConfirmation("delete")}>Delete Saved Local Data</Button>
        </div>
        {confirmation && (
          <div role="group" aria-label="Confirm workspace action" className="space-y-2 rounded-md border border-border p-3 text-sm">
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
