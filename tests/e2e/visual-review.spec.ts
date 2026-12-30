import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { analysisPath, proposal, questionnaireResponse } from "./fixtures/analysis";

const outputDirectory = process.env.BRIEFREADY_SCREENSHOTS_DIR;

for (const viewport of [
  { label: "desktop", width: 1440, height: 960 },
  { label: "mobile", width: 390, height: 844 },
]) {
  test(`${viewport.label} workspace supports the redesigned onboarding and analysis`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    let requests = 0;
    await page.route(analysisPath, (route) => {
      requests++;
      expect(route.request().postDataJSON()).toEqual({ sourceText: proposal });
      return route.fulfill({ json: questionnaireResponse });
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Turn requests into clear scope." })).toBeVisible();
    await expect(page.getByRole("list", { name: "Requirements workflow" }).getByRole("listitem")).toHaveCount(3);
    await expect(page.getByRole("region", { name: "Local Workspace" }).getByText("Local saving is off.")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    if (outputDirectory) {
      await page.screenshot({ path: join(outputDirectory, `briefready-${viewport.label}-initial.png`), animations: "disabled" });
    }

    const privacy = page.locator("summary").filter({ hasText: "Privacy & AI processing" });
    const providerDetails = page.getByText(/The hosted NVIDIA trial may record inputs and outputs/);
    await expect(providerDetails).toBeHidden();
    await privacy.press("Enter");
    await expect(providerDetails).toBeVisible();
    await privacy.press("Enter");
    await expect(providerDetails).toBeHidden();

    await page.getByRole("button", { name: "Load Example Request" }).click();
    await page.getByRole("button", { name: "Analyze Request" }).click();
    await expect(page.locator("dl dt")).toHaveText(["Confirmed", "Unclear", "Missing Decisions", "Total Candidates"]);
    await expect(page.locator("dl dd")).toHaveText(["4", "4", "1", "8"]);
    await expect(page.getByRole("heading", { name: "Brief Studio" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Client Questionnaire" })).toBeVisible();
    await page.getByRole("button", { name: "Confirmed online payments" }).press("Enter");
    const inspector = page.getByRole("region", { name: "Evidence Inspector" });
    await expect(inspector).toBeFocused();
    await expect(inspector.locator("mark")).toHaveText("online payments");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    expect(requests).toBe(1);
    if (outputDirectory) {
      if (viewport.label === "mobile") {
        await page.getByRole("link", { name: "View analysis" }).click();
      } else {
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      await page.screenshot({
        path: join(outputDirectory, `briefready-${viewport.label}-completed.png`),
        animations: "disabled",
        fullPage: viewport.label === "desktop",
      });
    }
  });
}
