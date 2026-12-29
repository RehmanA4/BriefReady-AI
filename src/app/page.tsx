"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BriefShell } from "@/components/shell/BriefShell";
import { ClientRequestEditor } from "@/components/workspace/ClientRequestEditor";
import { AnalysisControls } from "@/components/workspace/AnalysisControls";
import { AnalysisWarning } from "@/components/workspace/AnalysisWarning";
import { AnalysisResults } from "@/components/workspace/AnalysisResults";
import { LocalWorkspaceSettings } from "@/components/workspace/LocalWorkspaceSettings";
import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
import { CardTitle } from "@/components/ui/card";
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
      <div className="mx-auto grid max-w-screen-2xl gap-6 p-3 sm:p-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:p-8">
        {/* Left column: Editor and controls */}
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Client Request</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-4 pt-0 sm:px-6">
              <AnalysisWarning />
              <ClientRequestEditor
                value={sourceText}
                onChange={handleSourceChange}
                byteCount={byteCount}
                maxBytes={MAX_SOURCE_BYTES}
              />
            </CardContent>
          </Card>

          <AnalysisControls
            onAnalyze={handleAnalyze}
            onLoadExample={() => handleSourceChange(EXAMPLE_REQUEST)}
            isAnalyzing={analysis.status === "analyzing"}
            disabled={!canAnalyze}
          />
          <LocalWorkspaceSettings storage={storage} onClear={() => clearAnalysis("")} />
        </div>

        {/* Right column: Results */}
        <div className="flex min-w-0 flex-col gap-4">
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
          ) : (
            <Card className="flex-1">
              <CardHeader>
                <CardTitle className="text-lg">Analysis Results</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-3 py-6 text-center text-sm text-muted-foreground">
                {analysis.status === "analyzing" ? (
                  <p role="status">Analyzing request…</p>
                ) : analysis.status === "error" ? (
                  <>
                    <p role="alert" className="text-red-700">{analysis.error}</p>
                    <button
                      onClick={handleAnalyze}
                      className="mt-4 text-sm text-primary hover:underline"
                    >
                      Try again
                    </button>
                  </>
                ) : (
                  <>
                    <p>Paste a client request and click Analyze.</p>
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </BriefShell>
  );
}
