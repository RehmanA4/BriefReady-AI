import "server-only";

import { z } from "zod";
import { CandidateExplicitnessSchema, ExtractionCategorySchema } from "@/domains/extraction";
import { EXTRACTION_SYSTEM_PROMPT } from "@/modules/extraction/prompt";
import { AiProviderError, type AiProvider, type AiProviderConfig } from "./provider";
import { requestExtraction } from "./transport";

const chatEnvelope = z.object({
  model: z.string().max(200).regex(/^[\w][\w./:-]*$/).optional().catch(undefined),
  choices: z.array(z.object({
    finish_reason: z.string(),
    message: z.object({
      content: z.string().nullable(),
      refusal: z.string().nullable().optional(),
      reasoning_content: z.unknown().optional(),
      reasoning: z.unknown().optional(),
    }),
  })).length(1),
});

export const NVIDIA_EXTRACTION_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
const NVIDIA_HOST = "integrate.api.nvidia.com";

function schemaObject(properties: Record<string, object>) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

const text = { type: "string" };
const nullableText = { type: ["string", "null"] };
// The hosted endpoint accepts this schema subset. Zod still validates the full application contract.
const nemotronSchema = schemaObject({
  candidates: {
    type: "array",
    items: schemaObject({
      category: { type: "string", enum: ExtractionCategorySchema.options },
      description: text,
      quotation: nullableText,
      proposedInterpretation: nullableText,
      explicitness: { type: "string", enum: CandidateExplicitnessSchema.options },
      structuredValue: { type: ["string", "number", "boolean", "null"] },
      ambiguityExplanation: nullableText,
      suggestedClarification: nullableText,
    }),
  },
  missingDecisions: {
    type: "array",
    items: schemaObject({ decision: text, whyRequired: text, suggestedQuestion: nullableText }),
  },
});

export class OpenAICompatibleProvider implements AiProvider {
  readonly name = "openai-compatible";
  readonly model: string;

  constructor(private readonly config: AiProviderConfig) {
    this.model = config.model;
  }

  async extract(sourceText: string, signal?: AbortSignal) {
    if (!this.config.apiKey || !this.config.baseUrl) throw new AiProviderError("missing_configuration");
    const url = `${this.config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const endpoint = new URL(url);
    const isNemotron = endpoint.origin === `https://${NVIDIA_HOST}` &&
      endpoint.pathname === "/v1/chat/completions" && this.model === NVIDIA_EXTRACTION_MODEL;
    const jsonMode = isNemotron
      ? this.config.nvidiaJsonMode === "prompt" ? "prompt" : "json_schema"
      : "json_object";
    const responseFormat = jsonMode === "json_schema"
      ? { type: "json_schema", json_schema: { name: "briefready_extraction", strict: true, schema: nemotronSchema } }
      : { type: "json_object" };
    const tokenLimit = endpoint.hostname === "api.openai.com"
      ? { max_completion_tokens: this.config.maxOutputTokens }
      : { max_tokens: this.config.maxOutputTokens };
    return requestExtraction(url, {
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${this.config.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
          { role: "user", content: sourceText },
        ],
        ...(jsonMode === "prompt" ? {} : { response_format: responseFormat }),
        ...(isNemotron ? { chat_template_kwargs: { enable_thinking: false } } : {}),
        ...tokenLimit,
        stream: false,
      }),
    }, this.config, (payload, status) => {
      const parsed = chatEnvelope.safeParse(payload);
      if (!parsed.success) return undefined;
      const { finish_reason, message } = parsed.data.choices[0];
      if (finish_reason === "length") {
        throw new AiProviderError("invalid_structured_output", false, null, status, "truncated");
      }
      if (finish_reason !== "stop" || message.refusal || !message.content?.trim()) return undefined;
      return {
        content: message.content,
        returnedModel: parsed.data.model,
        jsonMode,
        reasoningPresent: Boolean(message.reasoning_content || message.reasoning),
      };
    }, signal);
  }
}
