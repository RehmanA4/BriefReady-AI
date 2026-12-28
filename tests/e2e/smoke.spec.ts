import { test, expect } from "@playwright/test";

test("homepage renders with branding", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/BriefReady AI/);
  await expect(page.getByRole("heading", { name: "BriefReady AI" })).toBeVisible();
  await expect(
    page.getByRole("banner").getByText("Clarity Before Code"),
  ).toBeVisible();
  const startBrief = page.getByRole("button", { name: "Start New Brief" });
  await expect(startBrief).toBeDisabled();
  await expect(startBrief).toHaveCSS("background-color", "rgb(37, 99, 235)");
});

test("health endpoint responds", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  const body = await response.json();
  expect(body.status).toBe("ok");
  expect(body.service).toBe("BriefReady AI");
  expect(body.environment).toBe("development");
  expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
});

test("extraction fails safely without credentials", async ({ request }) => {
  const response = await request.post("/api/extract", { data: { sourceText: "Build a customer portal." } });
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(await response.json()).toMatchObject({ code: "missing_configuration", retryable: false });
});

test("extraction rejects malformed JSON before invoking AI", async ({ request }) => {
  const response = await request.post("/api/extract", {
    data: Buffer.from("{"),
    headers: { "Content-Type": "application/json" },
  });
  expect(response.status()).toBe(400);
  expect(await response.json()).toEqual({ error: "Invalid JSON request body" });
});

test("hybrid extraction explicitly degrades to exact deterministic evidence without credentials", async ({ request }) => {
  const sourceText = "🚀 Build a modern website with five pages. Maximum budget is ₹25,000. Deliver ASAP.";
  const response = await request.post("/api/extract?mode=hybrid", { data: { sourceText } });
  expect(response.status()).toBe(200);
  const result = await response.json();
  expect(result.metadata).toMatchObject({
    mode: "degraded-deterministic-only", degradedMode: true, semanticFailure: { code: "missing_configuration" },
  });
  expect(result.candidates).toContainEqual(expect.objectContaining({
    quotation: "₹25,000", normalizedValue: 25000, provenance: "deterministic-only",
  }));
  for (const { start, end, quotation } of result.candidates) {
    expect(sourceText.slice(start, end)).toBe(quotation);
  }
});

test("analysis labels provider degradation and preserves unresolved page counts", async ({ request }) => {
  const sourceText = "🚀 Build a modern e-commerce website with five pages. It should have ten separate pages. Deliver ASAP.";
  const response = await request.post("/api/analyze", { data: { sourceText } });
  expect(response.status()).toBe(200);
  const result = await response.json();
  expect(result.metadata).toMatchObject({ mode: "degraded-deterministic-only", degradedMode: true });
  expect(result.missingDecisions).toEqual([]);
  for (const value of [5, 10]) {
    expect(result.requirements).toContainEqual(expect.objectContaining({
      normalizedValue: value, unit: "pages", classification: "unclear", conflictStatus: "open", reviewStatus: "pending",
    }));
  }
});
