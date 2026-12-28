import "server-only";

import { z } from "zod";
import { CandidateExplicitnessSchema, ExtractionCategorySchema, MAX_EXTRACTION_ITEMS } from "@/domains/extraction";
import { EXTRACTION_SYSTEM_PROMPT } from "@/modules/extraction/prompt";
import { AiProviderError, type AiProvider, type AiProviderConfig } from "./provider";
import { requestExtraction } from "./transport";

const geminiEnvelope = z.object({
  candidates: z.array(z.object({
    finishReason: z.literal("STOP"),
    content: z.object({
      parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })),
    }),
  })).length(1),
});

const nullableText = { type: ["string", "null"] };
const responseJsonSchema = {
  type: "object",
  properties: {
    candidates: {
      type: "array",
      maxItems: MAX_EXTRACTION_ITEMS,
      items: {
        type: "object",
        properties: {
          category: { type: "string", enum: ExtractionCategorySchema.options },
          description: { type: "string" },
          quotation: nullableText,
          proposedInterpretation: nullableText,
          explicitness: { type: "string", enum: CandidateExplicitnessSchema.options },
          structuredValue: { type: ["object", "string", "number", "boolean", "null"] },
          ambiguityExplanation: nullableText,
          suggestedClarification: nullableText,
        },
        required: ["category", "description", "explicitness"],
      },
    },
    missingDecisions: {
      type: "array",
      maxItems: MAX_EXTRACTION_ITEMS,
      items: {
        type: "object",
        properties: {
          decision: { type: "string" },
          whyRequired: { type: "string" },
          suggestedQuestion: nullableText,
        },
        required: ["decision", "whyRequired"],
      },
    },
  },
  required: ["candidates", "missingDecisions"],
};

export class GeminiProvider implements AiProvider {
  readonly name = "gemini";
  readonly model: string;

  constructor(private readonly config: AiProviderConfig) {
    this.model = config.model;
  }

  async extract(sourceText: string, signal?: AbortSignal) {
    if (!this.config.apiKey) throw new AiProviderError("missing_configuration");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
    return requestExtraction(url, {
      headers: { "Content-Type": "application/json", "x-goog-api-key": this.config.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: EXTRACTION_SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: sourceText }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema,
          maxOutputTokens: this.config.maxOutputTokens,
          temperature: 0,
        },
      }),
    }, this.config, (payload) => {
      const parsed = geminiEnvelope.safeParse(payload);
      if (!parsed.success) return undefined;
      const content = parsed.data.candidates[0].content.parts.filter((part) => !part.thought).map((part) => part.text ?? "").join("");
      return { content };
    }, signal);
  }
}
