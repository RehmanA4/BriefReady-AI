import { expect, test, type Page } from "@playwright/test";
import { analysisPath, proposal, proposalResponse, questionnaireResponse } from "./fixtures/analysis";

async function analyzeProposal(page: Page, response: typeof proposalResponse) {
  await page.route(analysisPath, async (route) => {
    expect(route.request().postDataJSON()).toEqual({ sourceText: proposal });
    await route.fulfill({ json: response });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Load Example Request" }).click();
  await page.getByRole("button", { name: "Analyze Request" }).click();
  return page.getByRole("region", { name: "Client Questionnaire" });
}

test("questionnaire displays prioritized questions, follows evidence links and copies API text", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const panel = await analyzeProposal(page, questionnaireResponse);
  const questions = panel.getByRole("list", { name: "Clarification questions" });
  await expect(questions.getByRole("heading")).toHaveText([
    "Should the website have five pages or ten?",
    "Which payment gateway should checkout use?",
    "What delivery date should we plan for?",
    "Which visual references should we use?",
  ]);
  for (const priority of ["Blocker", "High", "Medium", "Low"]) {
    await expect(panel.getByRole("button", { name: `${priority} (1)` })).toBeVisible();
  }
  await expect(panel.getByRole("button", { name: "All (4)" })).toHaveAttribute("aria-pressed", "true");
  await expect(questions.locator("blockquote")).toHaveText(["five pages", "ASAP"]);

  await panel.getByRole("button", { name: "Inspect evidence for ten separate pages" }).click();
  const inspector = page.getByRole("region", { name: "Evidence Inspector" });
  await expect(inspector).toBeFocused();
  await expect(inspector.locator("mark")).toHaveText("ten separate pages");

  const high = panel.getByRole("button", { name: "High (1)" });
  await high.click();
  await expect(high).toHaveAttribute("aria-pressed", "true");
  await expect(questions.getByRole("heading")).toHaveText(["Which payment gateway should checkout use?"]);
  await expect(questions.getByText("Why clarification is needed Gateway selection affects checkout integration.")).toBeVisible();
  await expect(questions.getByText("Payment gateway selection", { exact: true })).toBeVisible();
  await expect(questions.getByText("No source quotation for this missing decision.")).toBeVisible();
  await expect(questions.locator("blockquote")).toHaveCount(0);

  await questions.getByRole("button", { name: "Copy Question" }).click();
  await expect(panel.getByRole("status")).toHaveText("Question copied.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Which payment gateway should checkout use?");
  await panel.getByRole("button", { name: "Copy All Questions" }).click();
  await expect(panel.getByRole("status")).toHaveText("Questionnaire copied.");
  expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n"))
    .toBe(questionnaireResponse.questionnaire.plainText);

  await page.getByRole("textbox", { name: "Client request" }).fill("Build a customer portal.");
  await expect(panel).toHaveCount(0);
});

test("questionnaire explains an empty result and disables copying", async ({ page }) => {
  const panel = await analyzeProposal(page, proposalResponse);
  await expect(panel.getByText("No clarification questions were identified.")).toBeVisible();
  await expect(panel.getByText("Review the requirements and missing decisions before proceeding.")).toBeVisible();
  await expect(panel.getByRole("button", { name: "All (0)" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Copy All Questions" })).toBeDisabled();
});

test("questionnaire keeps the degraded warning and reports clipboard denial at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async () => { throw new DOMException("Clipboard access denied", "NotAllowedError"); },
    });
  });
  const panel = await analyzeProposal(page, {
    ...questionnaireResponse,
    metadata: { ...questionnaireResponse.metadata, mode: "degraded-deterministic-only", degradedMode: true },
    questionnaire: {
      ...questionnaireResponse.questionnaire,
      metadata: { ...questionnaireResponse.questionnaire.metadata, degradedMode: true },
    },
  });
  await expect(panel.getByText("Limited analysis: semantic extraction was unavailable.", { exact: false })).toBeVisible();
  await panel.getByRole("button", { name: "Copy All Questions" }).click();
  await expect(panel.getByRole("status")).toHaveText("Could not copy questionnaire. Check clipboard access and try again.");
  await expect(panel.getByRole("button", { name: "Copy All Questions" })).toBeEnabled();
});
