"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, FileText } from "lucide-react";
import { BriefShell } from "@/components/shell/BriefShell";
import { ClientRequestEditor } from "@/components/workspace/ClientRequestEditor";
import { AnalysisControls } from "@/components/workspace/AnalysisControls";
import { AnalysisWarning } from "@/components/workspace/AnalysisWarning";
import { AnalysisResults } from "@/components/workspace/AnalysisResults";
import { AnalysisPlaceholder } from "@/components/workspace/AnalysisPlaceholder";
import { LocalWorkspaceSettings } from "@/components/workspace/LocalWorkspaceSettings";
import { WorkspaceIntro } from "@/components/workspace/WorkspaceIntro";
import { Card, CardContent } from "@/components/ui/card";
import { AnalysisResponseSchema } from "@/domains/classification";
import { MAX_SOURCE_BYTES } from "@/domains/extraction";
import { useLocalWorkspace } from "@/lib/use-local-workspace";
import { createWorkspaceAnalysis, type WorkspaceAnalysis, type WorkspaceContent } from "@/lib/workspace-record";

const EXAMPLE_REQUEST =
  "Build a modern e-commerce website with five pages. It should have ten separate pages and online payments. Our maximum budget is ₹25,000. Deliver it ASAP. We will provide the logo.";

type AnalysisState =
  | { status: "idle" | "analyzing" }
  | { status: "error"; error: string }
  | { status: "success"; snapshot: WorkspaceAnalysis; revision: number };

export default function HomePage() {
  const [sourceText, setSourceText] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisState>({ status: "idle" });
  const abortControllerRef = useRef<AbortController | null>(null);
  const revisionRef = useRef(0);
  const interacted = useRef(false);
  const snapshot = analysis.status === "success" && analysis.snapshot.source === sourceText ? analysis.snapshot : null;
  const workspace = useMemo(() => ({ sourceText, analysis: snapshot }), [sourceText, snapshot]);
  const restore = useCallback((content: WorkspaceContent) => {
    if (interacted.current) return;
    setSourceText(content.sourceText);
    if (content.analysis) setAnalysis({ status: "success", snapshot: content.analysis, revision: ++revisionRef.current });
  }, []);
  const storage = useLocalWorkspace(workspace, restore);
  const requestBody = JSON.stringify({ sourceText });
  const byteCount = new TextEncoder().encode(requestBody).byteLength;
  const canAnalyze = sourceText.trim().length > 0 && byteCount <= MAX_SOURCE_BYTES && analysis.status !== "analyzing";

  useEffect(() => () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  function handleSourceChange(next: string) {
    if (next === sourceText) return;
    clearAnalysis(next);
  }

  function clearAnalysis(next: string) {
    interacted.current = true;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setSourceText(next);
    setAnalysis({ status: "idle" });
  }

  async function handleAnalyze() {
    if (!canAnalyze || abortControllerRef.current) return;
    interacted.current = true;
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    const revision = ++revisionRef.current;
    setAnalysis({ status: "analyzing" });

    try {
      const response = await fetch("/api/analyze?mode=hybrid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: requestBody,
        signal: abortController.signal,
      });

      const data: unknown = await response.json().catch(() => null);
      if (abortControllerRef.current !== abortController) return;
      if (!response.ok) {
        const message = data && typeof data === "object" && "error" in data && typeof data.error === "string"
          ? data.error : `Analysis failed (${response.status}).`;
        throw new Error(message);
      }
      const parsed = AnalysisResponseSchema.safeParse(data);
      if (!parsed.success) throw new Error("The analysis service returned an invalid result.");
      const { mode, ...metadata } = parsed.data.metadata;
      setAnalysis({
        status: "success",
        snapshot: createWorkspaceAnalysis(sourceText, { ...parsed.data, metadata: { ...metadata, sourceMode: mode } }),
        revision,
      });
    } catch (error) {
      if (abortControllerRef.current !== abortController) return;
      setAnalysis({
        status: "error",
        error:
          error instanceof Error
            ? error.message
            : "Analysis failed. Please try again.",
      });
    } finally {
      if (abortControllerRef.current === abortController) abortControllerRef.current = null;
    }
  }

  return (
    <BriefShell>
      <div className="mx-auto max-w-[88rem] px-4 pt-5 pb-12 sm:px-8 sm:pt-9">
        <WorkspaceIntro />
        <div id="workspace" tabIndex={-1} className="grid scroll-mt-20 items-start gap-4 rounded-xl lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.8fr)] lg:grid-rows-[auto_1fr] xl:gap-5">
          <div className="flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-start-1">
            <Card role="region" aria-labelledby="request-heading">
              <header className="flex items-center gap-3 px-4 py-4 sm:px-5">
                <span className="workspace-icon"><FileText aria-hidden="true" size={18} /></span>
                <div>
                  <h2 id="request-heading" className="font-semibold tracking-tight">Client Request</h2>
                  <p className="text-xs text-muted-foreground">Project notes, emails, or a rough brief</p>
                </div>
              </header>
              <CardContent className="space-y-4">
                <ClientRequestEditor
                  value={sourceText}
                  onChange={handleSourceChange}
                  byteCount={byteCount}
                  maxBytes={MAX_SOURCE_BYTES}
                />
                <AnalysisControls
                  onAnalyze={handleAnalyze}
                  onLoadExample={() => handleSourceChange(EXAMPLE_REQUEST)}
                  isAnalyzing={analysis.status === "analyzing"}
                  disabled={!canAnalyze}
                />
                <AnalysisWarning />
              </CardContent>
            </Card>
            {snapshot && (
              <a href="#analysis" className="flex items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-accent px-3 py-2.5 text-sm font-semibold text-accent-foreground lg:hidden">
                View analysis <ArrowDown aria-hidden="true" size={16} />
              </a>
            )}
          </div>

          <div id="analysis" className="min-w-0 scroll-mt-20 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            {analysis.status === "success" && snapshot ? (
              <AnalysisResults
                key={analysis.revision}
                snapshot={snapshot}
                onOutputsChange={(change) => {
                  const revision = analysis.revision;
                  setAnalysis((current) => current.status === "success" && current.revision === revision
                    ? { ...current, snapshot: { ...current.snapshot, ...change } } : current);
                }}
              />
            ) : analysis.status === "error" ? (
              <AnalysisPlaceholder state="error" message={analysis.error} onRetry={handleAnalyze} />
            ) : (
              <AnalysisPlaceholder state={analysis.status === "analyzing" ? "analyzing" : "idle"} />
            )}
          </div>
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <LocalWorkspaceSettings storage={storage} onClear={() => clearAnalysis("")} />
          </div>
        </div>
      </div>
    </BriefShell>
  );
}
