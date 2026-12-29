import "server-only";
import { AiProviderError } from "./ai/provider";

export function rejectServerCredentials(value: string | object) {
  const secrets = [process.env.AI_API_KEY, process.env.UPSTASH_REDIS_REST_TOKEN];
  const text = typeof value === "string" ? value : JSON.stringify(value);
  for (const configured of secrets) {
    const secret = configured?.trim();
    if (secret && text.includes(typeof value === "string" ? secret : JSON.stringify(secret).slice(1, -1))) {
      throw new AiProviderError("invalid_structured_output");
    }
  }
}
