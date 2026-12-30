"use client";

import { AlertCircle, FileSearch, Layers, LoaderCircle, MessageSquareText, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type PlaceholderProps =
  | { state: "idle" | "analyzing" }
  | { state: "error"; message: string; onRetry: () => void };

export function AnalysisPlaceholder(props: PlaceholderProps) {
  const { state } = props;
  return (
    <Card aria-labelledby="analysis-heading" aria-busy={state === "analyzing"}>
      <header className="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <span className="workspace-icon"><Layers aria-hidden="true" size={18} /></span>
        <h2 id="analysis-heading" className="font-semibold tracking-tight">Analysis Results</h2>
      </header>
      <CardContent className="flex flex-col items-center justify-center px-5 py-5 text-center sm:min-h-[21rem] sm:px-8 sm:py-8">
        {state === "analyzing" ? (
          <>
            <span className="workspace-icon mb-4 size-12">
              <LoaderCircle aria-hidden="true" size={23} className="motion-safe:animate-spin" />
            </span>
            <p role="status" className="text-lg font-semibold tracking-tight">Analyzing request…</p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Finding requirements, checking their source evidence, and preparing the brief and questions.
            </p>
          </>
        ) : state === "error" ? (
          <>
            <span className="mb-4 inline-flex size-12 items-center justify-center rounded-xl bg-rose-50 text-rose-800">
              <AlertCircle aria-hidden="true" size={23} />
            </span>
            <p className="text-lg font-semibold tracking-tight">Couldn’t analyze the request</p>
            <p role="alert" className="mt-2 max-w-sm text-sm leading-relaxed text-rose-800 [overflow-wrap:anywhere]">{props.message}</p>
            <Button type="button" variant="outline" size="sm" onClick={props.onRetry} className="mt-5">
              <RotateCcw aria-hidden="true" size={15} /> Try again
            </Button>
          </>
        ) : (
          <>
            <span className="workspace-icon mb-4 hidden size-12 rounded-xl ring-4 ring-background sm:inline-flex">
              <FileSearch aria-hidden="true" size={24} />
            </span>
            <p className="text-xl font-semibold tracking-tight">Start with a client request</p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Paste your notes or load the example, then choose <strong className="font-semibold text-foreground">Analyze Request</strong>.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border pt-4 text-xs font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><FileSearch aria-hidden="true" size={14} className="text-primary" /> Source evidence</span>
              <span className="inline-flex items-center gap-1.5"><MessageSquareText aria-hidden="true" size={14} className="text-primary" /> Clarification questions</span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
