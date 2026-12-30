import { ExtractionService } from "@/modules/extraction/service";
import { HybridExtractionPipeline } from "@/modules/extraction/hybrid/pipeline";
import { handleInferenceRequest } from "@/server/inference-request";

export const maxDuration = 75;

export function POST(request: Request) {
  return handleInferenceRequest(request, "semantic", async (sourceText, mode) => {
    if (mode === "hybrid") return new HybridExtractionPipeline().extract(sourceText, request.signal);
    const result = await new ExtractionService().extract(sourceText, request.signal);
    return { ...result, metadata: { ...result.metadata, mode: "semantic" } };
  });
}
