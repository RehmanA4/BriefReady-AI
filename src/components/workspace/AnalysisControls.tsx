"use client";

import { Button } from "@/components/ui/button";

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
    <div className="flex flex-col sm:flex-row sm:items-end gap-4">
      <Button
        onClick={onAnalyze}
        disabled={disabled || isAnalyzing}
        className="w-full sm:w-auto"
      >
        {isAnalyzing ? (
          <>
            Analyzing…
          </>
        ) : (
          "Analyze Request"
        )}
      </Button>
      <Button
        variant="outline"
        onClick={onLoadExample}
        className="w-full sm:w-auto"
      >
        Load Example Request
      </Button>
    </div>
  );
}
