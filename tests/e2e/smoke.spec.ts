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
