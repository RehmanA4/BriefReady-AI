import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: mode === "live-smoke" ? ["src/server/ai/smoke.test.ts"] : ["**/*.{test,spec}.{ts,tsx}"],
    exclude: [
      "node_modules", ".next", "out", "dist", "playwright-report", "tests/e2e",
      ...(mode === "live-smoke" ? [] : ["src/server/ai/smoke.test.ts"]),
    ],
  },
}));
