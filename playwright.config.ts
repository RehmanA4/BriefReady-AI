import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";
const production = process.env.PLAYWRIGHT_PRODUCTION === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run ${production ? "start" : "dev"} -- --hostname 127.0.0.1 --port 3100`,
    env: { AI_PROVIDER: "gemini", AI_MODEL: "", AI_API_KEY: "", AI_BASE_URL: "", API_QUOTA_BACKEND: "memory", VERCEL: "" },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120 * 1000,
  },
});
