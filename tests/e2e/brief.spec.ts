import { expect, test } from "@playwright/test";
import { analysisPath, proposal, proposalResponse, questionnaireResponse, requirement, responseFor } from "./fixtures/analysis";

test("proposal brief and checklist can be edited, reset and copied without changing source evidence", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route(analysisPath, async (route) => {
    expect(route.request().postDataJSON()).toEqual({ sourceText: proposal });
    await route.fulfill({ json: proposalResponse });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Load Example Request" }).click();
  const source = page.getByRole("textbox", { name: "Client request" });
  await expect(source).toHaveValue(proposal);
  await page.getByRole("button", { name: "Analyze Request" }).click();

  const studio = page.getByRole("region", { name: "Brief Studio" });
  const brief = studio.getByRole("textbox", { name: "Project brief" });
  await expect(brief).toHaveValue(/Confirmed Developer Deliverables/);
  const draft = await brief.inputValue();
  const [scope, details] = draft.split("## Budget");
  expect(scope).toContain("e-commerce website");
  expect(scope).toContain("online payments");
  expect(scope).not.toMatch(/₹25,000|logo|five pages|ten separate pages|modern|ASAP/);
  expect(details).toMatch(/Maximum budget ₹25,000[\s\S]*## Client Responsibilities[\s\S]*We will provide the logo/);
  expect(details.split("## To be Confirmed")[1]).toMatch(/five pages[\s\S]*ten separate pages[\s\S]*modern[\s\S]*ASAP/);

  await page.getByRole("button", { name: /confirmed online payments/i }).click();
  const evidence = page.locator("mark");
  await expect(evidence).toHaveText("online payments");
  const edit = draft.replace("online payments", "Manual payment note");
  await brief.fill(edit);
  await expect(studio.getByText("Manually edited")).toBeVisible();
  await expect(source).toHaveValue(proposal);
  await expect(evidence).toHaveText("online payments");
  await studio.getByRole("button", { name: "Copy Brief" }).click();
  await expect(studio.getByRole("status")).toHaveText("Brief copied.");
  // The Windows system clipboard represents line breaks as CRLF.
  expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n")).toBe(edit);

  await studio.getByRole("button", { name: "Reset to Generated Draft" }).click();
  await studio.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(brief).toHaveValue(edit);
  await studio.getByRole("button", { name: "Reset to Generated Draft" }).click();
  await studio.getByRole("button", { name: "Confirm Reset" }).click();
  await expect(brief).toHaveValue(draft);
  await expect(studio.getByText("Manually edited")).toHaveCount(0);

  const checklist = page.getByRole("region", { name: "Deliverables Checklist" });
  await expect(checklist.getByRole("checkbox")).toHaveCount(2);
  const payments = checklist.getByRole("checkbox", { name: "online payments" });
  await payments.check();
  await expect(checklist.getByText("1 of 2 deliverables")).toBeVisible();
  await checklist.getByRole("button", { name: "Copy Checklist" }).click();
  await expect(checklist.getByRole("status")).toHaveText("Checklist copied.");
  expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n"))
    .toBe("[ ] e-commerce website\n[x] online payments");
  await payments.uncheck();
  await expect(checklist.getByText("0 of 2 deliverables")).toBeVisible();

  await source.fill("Build a customer portal.");
  await expect(studio).toHaveCount(0);
  await expect(checklist).toHaveCount(0);
  await expect(evidence).toHaveCount(0);
});

test("a late response for a previous request cannot replace the current brief or questionnaire", async ({ page }) => {
  const nextSource = "Build a customer portal.";
  await page.addInitScript(() => {
    // Exercise the request-identity guard even if the underlying fetch ignores cancellation.
    const fetch = window.fetch.bind(window);
    window.fetch = (input, init) => fetch(input, typeof input === "string" && input.startsWith("/api/analyze")
      ? { ...init, signal: undefined }
      : init);
  });
  let release: () => void = () => {};
  const delayed = new Promise<void>((resolve) => { release = resolve; });
  await page.route(analysisPath, async (route) => {
    if (route.request().postDataJSON().sourceText === proposal) {
      await delayed;
      await route.fulfill({ json: questionnaireResponse });
    } else {
      await route.fulfill({ json: responseFor([requirement(nextSource, "customer portal", "deliverable")]) });
    }
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Load Example Request" }).click();
  const analyze = page.getByRole("button", { name: "Analyze Request" });
  try {
    await Promise.all([page.waitForRequest(analysisPath), analyze.click()]);
    await page.getByRole("textbox", { name: "Client request" }).fill(nextSource);
    await analyze.click();
    const brief = page.getByRole("textbox", { name: "Project brief" });
    await expect(brief).toHaveValue(/customer portal/);
    const questionnaire = page.getByRole("region", { name: "Client Questionnaire" });
    await expect(questionnaire.getByText("No clarification questions were identified.")).toBeVisible();

    const oldResponse = page.waitForResponse((response) =>
      analysisPath.test(response.url()) && response.request().postDataJSON().sourceText === proposal);
    release();
    await (await oldResponse).finished();
    await expect(brief).not.toHaveValue(/e-commerce website/);
    await expect(page.getByRole("checkbox", { name: "customer portal" })).toBeVisible();
    await expect(questionnaire.getByRole("button", { name: "Copy All Questions" })).toBeDisabled();
    await expect(questionnaire.getByText("Should the website have five pages or ten?")).toHaveCount(0);
  } finally {
    release();
  }
});
