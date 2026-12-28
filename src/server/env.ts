import "server-only";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  NEXT_PUBLIC_APP_NAME: z.string().default("BriefReady AI"),
  NEXT_PUBLIC_APP_TAGLINE: z.string().default("Clarity Before Code"),
  NEXT_PUBLIC_BASE_URL: z.url().default("http://localhost:3000"),
});

type Env = z.infer<typeof envSchema>;

function optionalSetting(value: string | undefined) {
  return value?.trim() || undefined;
}

function boundedInteger(min: number, max: number, fallback: string) {
  return z.string().regex(/^\d+$/).default(fallback).transform(Number).pipe(z.number().int().min(min).max(max));
}

const aiEnvSchema = z.object({
  AI_PROVIDER: z.enum(["gemini", "openai-compatible", "mock"]).optional(),
  AI_MODEL: z.string().regex(/^[\w][\w./:-]{0,199}$/).optional(),
  AI_API_KEY: z.string().min(1).max(4096).regex(/^[\x21-\x7E]+$/).optional(),
  AI_BASE_URL: z.url().refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash;
  }).optional(),
  AI_TIMEOUT_MS: boundedInteger(100, 60_000, "30000"),
  AI_MAX_RETRIES: boundedInteger(0, 3, "1"),
  AI_MAX_OUTPUT_TOKENS: boundedInteger(1, 16_384, "4096"),
  AI_NVIDIA_JSON_MODE: z.enum(["schema", "prompt"]).default("schema"),
});

export function getServerEnv(): Env {
  const result = envSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_APP_TAGLINE: process.env.NEXT_PUBLIC_APP_TAGLINE,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  });
  if (!result.success) throw new Error("Invalid server environment");
  return result.data;
}

export function getAiEnv() {
  return aiEnvSchema.safeParse({
    AI_PROVIDER: optionalSetting(process.env.AI_PROVIDER),
    AI_MODEL: optionalSetting(process.env.AI_MODEL),
    AI_API_KEY: optionalSetting(process.env.AI_API_KEY),
    AI_BASE_URL: optionalSetting(process.env.AI_BASE_URL),
    AI_TIMEOUT_MS: optionalSetting(process.env.AI_TIMEOUT_MS),
    AI_MAX_RETRIES: optionalSetting(process.env.AI_MAX_RETRIES),
    AI_MAX_OUTPUT_TOKENS: optionalSetting(process.env.AI_MAX_OUTPUT_TOKENS),
    AI_NVIDIA_JSON_MODE: optionalSetting(process.env.AI_NVIDIA_JSON_MODE),
  });
}
