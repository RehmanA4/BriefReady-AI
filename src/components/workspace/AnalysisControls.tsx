"use client";

import { Button } from "@/components/ui/button";
import { ArrowRight, FileText, LoaderCircle } from "lucide-react";

export interface AnalysisControlsProps {
  onAnalyze: () => void;
  onLoadExample: () => void;
  isAnalyzing: boolean;
  disabled?: boolean;
}

export function AnalysisControls({
  onAnalyze,
  onLoadExample,
  isAnalyzing,
  disabled = false,
}: AnalysisControlsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        onClick={onAnalyze}
        disabled={disabled || isAnalyzing}
        className="min-h-11 flex-[1_1_auto]"
      >
        {isAnalyzing ? (
          <>
            <LoaderCircle aria-hidden="true" size={16} className="motion-safe:animate-spin" /> Analyzing…
          </>
        ) : (
          <>Analyze Request <ArrowRight aria-hidden="true" size={16} /></>
        )}
      </Button>
      <Button
        type="button"
        variant="outline"
        aria-label="Load Example Request"
        onClick={onLoadExample}
        className="min-h-11 flex-[1_1_auto]"
      >
        <FileText aria-hidden="true" size={16} />
        <span className="sm:hidden">Load example</span>
        <span className="hidden sm:inline">Load Example Request</span>
      </Button>
    </div>
  );
}
