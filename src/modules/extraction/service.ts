import "server-only";

import { randomUUID } from "node:crypto";
import {
  ExtractionRequestSchema,
  ExtractionResponseSchema,
  MAX_SOURCE_BYTES,
} from "@/domains/extraction";
import { matchesSourceQuotation } from "@/domains/offsets";
import { AiProviderError } from "@/server/ai/provider";
import { selectProvider } from "@/server/ai/registry";
import { EXTRACTION_PROMPT_VERSION } from "./prompt";

export class ExtractionService {
  async extract(sourceText: string, signal?: AbortSignal) {
    if (!ExtractionRequestSchema.safeParse({ sourceText }).success || Buffer.byteLength(sourceText) > MAX_SOURCE_BYTES) {
      throw new TypeError("Invalid extraction source text");
    }

    const provider = selectProvider();
    const { output, upstream } = await provider.extract(sourceText, signal);
    const validated = ExtractionResponseSchema.safeParse(output);
    if (!validated.success) throw new AiProviderError("invalid_structured_output");

    const { missingDecisions } = validated.data;
    const warnings: string[] = [];
    if (provider.name === "mock") warnings.push("Mock provider is active. No live inference was performed.");

    let quotationDiscarded = false;
    const candidates = validated.data.candidates.map((candidate) => {
      let { quotation } = candidate;
      if (quotation !== null) {
        const start = sourceText.indexOf(quotation);
        if (!matchesSourceQuotation(sourceText, { start, end: start + quotation.length }, quotation)) {
          quotation = null;
          quotationDiscarded = true;
        }
      }
      return { ...candidate, id: randomUUID(), quotation };
    });
    if (quotationDiscarded) warnings.push("One or more model quotations did not match the source text and were removed.");

    const result = {
      candidates,
      missingDecisions,
      metadata: {
        provider: provider.name,
        model: provider.model,
        promptVersion: EXTRACTION_PROMPT_VERSION,
        processedAt: new Date().toISOString(),
        inputSize: sourceText.length,
        candidateCount: candidates.length,
        missingDecisionCount: missingDecisions.length,
        warnings,
        ...(upstream ? { upstream } : {}),
      },
    };
    const apiKey = process.env.AI_API_KEY?.trim();
    if (apiKey && JSON.stringify(result).includes(JSON.stringify(apiKey).slice(1, -1))) {
      throw new AiProviderError("invalid_structured_output");
    }
    return result;
  }
}
