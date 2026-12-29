import { expect, test } from "@playwright/test";
import { analysisPath, requirement, responseFor } from "./fixtures/analysis";

test("workspace rejects blank and oversized requests and recovers from failed analysis", async ({ page }) => {
  let calls = 0;
  await page.route(analysisPath, async (route) => {
    calls += 1;
    if (calls === 1) {
      await route.fulfill({ status: 504, json: { error: "AI extraction timed out.", code: "request_timeout" } });
    } else {
      await route.fulfill({ status: 200, contentType: "application/json", body: "{" });
    }
  });
  await page.goto("/");
  const editor = page.getByRole("textbox", { name: "Client request" });
  const analyze = page.getByRole("button", { name: "Analyze Request" });
  await editor.fill("   ");
  await expect(analyze).toBeDisabled();
  await editor.fill("🚀".repeat(12_500));
  await expect(editor).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/Exceeds limit by/)).toBeVisible();
  await expect(analyze).toBeDisabled();
  expect(calls).toBe(0);

  await editor.fill("Build a customer portal.");
  const error = page.getByRole("main").getByRole("alert");
  await analyze.click();
  await expect(error).toHaveText("AI extraction timed out.");
  await page.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(error).toHaveText("The analysis service returned an invalid result.");
  await expect(editor).toHaveValue("Build a customer portal.");
  await expect(page.getByRole("region", { name: "Brief Studio" })).toHaveCount(0);
  expect(calls).toBe(2);
});

test("mobile keyboard review preserves UTF-16 evidence and distinguishes links from conflicts", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const source = "🚀 Build a booking application. Add SMS only if approved. Do not include payments.";
  const conditional = requirement(source, "SMS", "functional-feature", { context: "conditional" });
  const prohibited = requirement(source, "payments", "functional-feature", { context: "negated" });
  const deliverable = requirement(source, "booking application", "deliverable", { relatedIds: [conditional.id] });
  await page.setViewportSize({ width: 320, height: 780 });
  await page.route(analysisPath, (route) => route.fulfill({ json: responseFor([deliverable, conditional, prohibited]) }));
  await page.goto("/");
  await page.getByRole("textbox", { name: "Client request" }).fill(source);
  await page.getByRole("button", { name: "Analyze Request" }).press("Enter");
  const board = page.getByRole("region", { name: "Classification Board" });
  const booking = board.getByRole("button", { name: /Confirmed booking application/ });
  await expect(booking.getByText("Conflict", { exact: true })).toHaveCount(0);
  await booking.press("Enter");
  const inspector = page.getByRole("region", { name: "Evidence Inspector" });
  await expect(inspector).toBeFocused();
  await expect(inspector.locator("mark")).toHaveText("booking application");
  await expect(inspector.getByText(/UTF-16 offsets \[11, 30\)/)).toBeVisible();
  const checklist = page.getByRole("region", { name: "Deliverables Checklist" });
  await expect(checklist.getByRole("checkbox")).toHaveCount(1);
  await expect(checklist.getByRole("checkbox")).toHaveAccessibleName("booking application");
  const draft = await page.getByRole("textbox", { name: "Project brief" }).inputValue();
  expect(draft).toMatch(/Exclusions and Negative Constraints[\s\S]*Do not include payments[\s\S]*Conditional Requirements[\s\S]*Add SMS only if approved/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(errors).toEqual([]);
});
