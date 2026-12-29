"use client";

import { useEffect, useRef, useState } from "react";
import { parseWorkspaceRecord, prepareWorkspaceRecord, workspaceId, type WorkspaceContent } from "./workspace-record";

type StorageStatus = {
  phase: "checking" | "off" | "saving" | "saved" | "error" | "unavailable";
  sessionId: string | null;
  savedAt: string | null;
  hasRecord: boolean;
  message?: string;
};

const off: StorageStatus = { phase: "off", sessionId: null, savedAt: null, hasRecord: false };

async function readWorkspace() {
  const { db } = await import("./db");
  return db.workspace.get(workspaceId);
}

export function useLocalWorkspace(content: WorkspaceContent, restore: (content: WorkspaceContent) => void) {
  const [status, setStatus] = useState<StorageStatus>({ ...off, phase: "checking" });
  const [managing, setManaging] = useState(false);
  const managingRef = useRef(false);
  const lastSaved = useRef<WorkspaceContent | null>(null);

  useEffect(() => {
    let active = true;
    function unavailable() {
      if (!active) return;
      active = false;
      setStatus({ ...off, phase: "unavailable", message: "Local storage is unavailable. You can still use this workspace." });
    }
    const deadline = window.setTimeout(unavailable, 4_000);
    void readWorkspace().then((raw) => {
      if (!active) return;
      if (raw === undefined) {
        setStatus(off);
        return;
      }
      const record = parseWorkspaceRecord(raw);
      if (!record) {
        setStatus({ ...off, phase: "error", hasRecord: true, message: "Saved workspace is invalid or incompatible. You can delete the saved copy." });
        return;
      }
      lastSaved.current = record.content;
      restore(record.content);
      setStatus({ phase: "saved", sessionId: record.sessionId, savedAt: record.savedAt, hasRecord: true });
    }).catch(unavailable).finally(() => window.clearTimeout(deadline));
    return () => {
      active = false;
      window.clearTimeout(deadline);
    };
  }, [restore]);

  const { sessionId } = status;
  useEffect(() => {
    if (!sessionId || managing || (lastSaved.current?.sourceText === content.sourceText && lastSaved.current.analysis === content.analysis)) return;

    let active = true;
    const timer = window.setTimeout(async () => {
      if (managingRef.current) return;
      const next = prepareWorkspaceRecord(content, sessionId);
      if (!next.record) {
        setStatus((previous) => ({ ...previous, phase: "error", message: next.error }));
        return;
      }
      const record = next.record;
      lastSaved.current = null;
      setStatus((previous) => ({ ...previous, phase: "saving", message: undefined }));
      try {
        const { db } = await import("./db");
        const written = await db.transaction("rw", db.workspace, async () => {
          // A tab with an old session cannot recreate data another tab deleted or replaced.
          const current = await db.workspace.get(workspaceId);
          if (current?.sessionId !== sessionId) return { saved: false, hasRecord: Boolean(current) };
          await db.workspace.put(record);
          return { saved: true, hasRecord: true };
        });
        if (!active || managingRef.current) return;
        if (written.saved) {
          lastSaved.current = content;
          setStatus({ phase: "saved", sessionId, savedAt: record.savedAt, hasRecord: true });
        } else {
          setStatus({ ...off, phase: "error", hasRecord: written.hasRecord, message: "Local saving stopped because the saved workspace changed in another tab." });
        }
      } catch {
        if (!active || managingRef.current) return;
        setStatus((previous) => ({ ...previous, phase: "error", message: "Local save failed. An earlier saved copy may still be on this device." }));
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [content, managing, sessionId]);

  async function enable() {
    if (managingRef.current || status.hasRecord || status.phase === "checking" || status.phase === "unavailable") return;
    managingRef.current = true;
    setManaging(true);
    try {
      const next = prepareWorkspaceRecord(content, crypto.randomUUID());
      if (!next.record) {
        setStatus({ ...off, phase: "error", message: next.error });
        return;
      }
      const record = next.record;
      const { db } = await import("./db");
      const added = await db.transaction("rw", db.workspace, async () => {
        if (await db.workspace.get(workspaceId)) return false;
        await db.workspace.add(record);
        return true;
      });
      if (!added) {
        setStatus({ ...off, phase: "error", hasRecord: true, message: "A saved workspace already exists. Refresh to restore it or delete the saved copy." });
        return;
      }
      lastSaved.current = content;
      setStatus({ phase: "saved", sessionId: record.sessionId, savedAt: record.savedAt, hasRecord: true });
    } catch {
      setStatus({ ...off, phase: "error", message: "Could not enable local saving. Your workspace is still available in this tab." });
    } finally {
      managingRef.current = false;
      setManaging(false);
    }
  }

  async function remove() {
    if (managingRef.current) return;
    managingRef.current = true;
    setManaging(true);
    try {
      const { db } = await import("./db");
      await db.workspace.delete(workspaceId);
      lastSaved.current = null;
      setStatus({ ...off, message: "Saved local data deleted." });
    } catch {
      setStatus((previous) => ({ ...previous, sessionId: null, phase: "error",
        message: "Could not delete saved local data. The copy may still be on this device. Try deleting it again." }));
    } finally {
      managingRef.current = false;
      setManaging(false);
    }
  }

  return { status, managing, enable, remove };
}
