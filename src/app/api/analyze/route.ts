import { AnalysisService } from "@/modules/intelligence/analysis";
import { handleInferenceRequest } from "@/server/inference-request";

export const maxDuration = 75;

export function POST(request: Request) {
  return handleInferenceRequest(request, "hybrid", async (sourceText, mode) => {
    const result = await new AnalysisService().analyzeSource(sourceText, request.signal, mode);
    const { sourceMode, ...metadata } = result.metadata;
    return { ...result, metadata: { ...metadata, mode: sourceMode } };
  });
}
