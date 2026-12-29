import "server-only";

import { ExtractionRequestSchema, MAX_SOURCE_BYTES } from "@/domains/extraction";
import { AiProviderError } from "@/server/ai/provider";
import { rejectServerCredentials } from "@/server/credential-boundary";
import { DeterministicExtractionEngine } from "@/modules/extraction/deterministic/engine";
import { ExtractionService } from "@/modules/extraction/service";
import { reconcileCandidates, type HybridExtractionResult } from "./reconcile";

export class HybridExtractionPipeline {
  private readonly deterministicEngine = new DeterministicExtractionEngine();
  private readonly semanticService = new ExtractionService();

  async extract(sourceText: string, signal?: AbortSignal): Promise<HybridExtractionResult> {
    const started = performance.now();
    if (!ExtractionRequestSchema.safeParse({ sourceText }).success || Buffer.byteLength(sourceText) > MAX_SOURCE_BYTES) {
      throw new TypeError("Invalid extraction source text");
    }
    rejectServerCredentials(sourceText);

    const semantic = this.semanticService.extract(sourceText, signal).then(
      (result) => ({ result, error: undefined, duration: performance.now() - started }),
      (error: unknown) => {
        if (!(error instanceof AiProviderError) || signal?.aborted ||
            error.code === "protection_unavailable" || error.code === "provider_budget_exhausted") throw error;
        return { result: undefined, error, duration: performance.now() - started };
      },
    );
    const deterministicStarted = performance.now();
    const deterministic = this.deterministicOnly(sourceText).then((result) => ({
      result, duration: performance.now() - deterministicStarted,
    }));
    const [semanticAttempt, rules] = await Promise.all([semantic, deterministic]);
    const live = semanticAttempt.result?.metadata.provider !== "mock" ? semanticAttempt.result : undefined;
    const warnings = [...(semanticAttempt.result?.metadata.warnings ?? [])];
    if (!live) warnings.push("Semantic inference unavailable. Returning deterministic candidates only.");
    if (rules.result.metadata.truncated) warnings.push("Deterministic candidate limit reached.");

    const reconciled = reconcileCandidates(live ?? { candidates: [], missingDecisions: [] }, rules.result, sourceText);
    return {
      candidates: reconciled.candidates,
      missingDecisions: reconciled.missingDecisions,
      metadata: {
        mode: live ? "hybrid" : "degraded-deterministic-only",
        semanticCandidateCount: live?.candidates.length ?? 0,
        deterministicCandidateCount: rules.result.candidates.length,
        reconciledCandidateCount: reconciled.candidates.length,
        duplicateCount: reconciled.duplicates,
        disagreementCount: reconciled.disagreements,
        semanticProcessingDurationMs: semanticAttempt.duration,
        deterministicProcessingDurationMs: rules.duration,
        totalProcessingDurationMs: performance.now() - started,
        degradedMode: !live,
        warnings,
        ...(live ? { semantic: live.metadata } : {}),
        ...(semanticAttempt.error ? { semanticFailure: {
          code: semanticAttempt.error.code,
          upstreamStatus: semanticAttempt.error.upstreamStatus,
        } } : {}),
      },
    };
  }

  deterministicOnly(sourceText: string) {
    return this.deterministicEngine.extract(sourceText);
  }
}
