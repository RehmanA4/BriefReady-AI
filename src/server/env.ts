import "server-only";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  NEXT_PUBLIC_APP_NAME: z.string().default("BriefReady AI"),
  NEXT_PUBLIC_APP_TAGLINE: z.string().default("Clarity Before Code"),
  NEXT_PUBLIC_BASE_URL: z.string().url().default("http://localhost:3000"),
});

type Env = z.infer<typeof envSchema>;

let envCache: Env | null = null;

/**
 * Load and validate server-side environment variables.
 * Never exposes AI API keys to the browser.
 */
export function getServerEnv(): Env {
  if (envCache) return envCache;

  const parsed = envSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_APP_TAGLINE: process.env.NEXT_PUBLIC_APP_TAGLINE,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid server environment: ${parsed.error.issues.map((e) => e.message).join(", ")}`,
    );
  }

  envCache = parsed.data;
  return envCache;
}

export type { Env };
