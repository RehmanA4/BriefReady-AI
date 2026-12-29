import { expect, test, type Page } from "@playwright/test";
import type { WorkspaceRecord } from "../../src/lib/workspace-record";
import { analysisPath, proposal, questionnaireResponse } from "./fixtures/analysis";

const providerData = "synthetic-provider-data-do-not-store";
const response = {
  ...questionnaireResponse,
  rawProviderResponse: providerData,
  authorization: providerData,
  metadata: { ...questionnaireResponse.metadata, warnings: [providerData], upstream: { status: 200, returnedModel: providerData } },
  questionnaire: {
    ...questionnaireResponse.questionnaire,
    questions: questionnaireResponse.questionnaire.questions.map((item) =>
      item.quotation === "forged" ? { ...item, quotation: "modern" } : item),
  },
};

function settings(page: Page) {
  return page.getByRole("region", { name: "Local Workspace" });
}

function sourceEditor(page: Page) {
  return page.getByRole("textbox", { name: "Client request" });
}

async function enableSaving(page: Page) {
  const toggle = settings(page).getByRole("checkbox", { name: "Save Workspace on This Device" });
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(settings(page).locator("time")).toBeVisible();
}

async function savedRecord(page: Page, replacement?: Record<string, unknown>): Promise<WorkspaceRecord | null> {
  return page.evaluate(async (value) => {
    const connection = await new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open("BriefReadyDB");
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
    });
    try {
      return await new Promise<WorkspaceRecord | null>((resolve, reject) => {
        const transaction = connection.transaction("workspace", value ? "readwrite" : "readonly");
        const table = transaction.objectStore("workspace");
        if (value) table.put(value);
        const request = table.get("current");
        transaction.oncomplete = () => resolve(request.result ?? null);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      connection.close();
    }
  }, replacement);
}

test("restores the whole workspace and exact evidence without a second AI request", async ({ page }) => {
  let analysisRequests = 0;
  await page.route(analysisPath, (route) => {
    analysisRequests += 1;
    expect(route.request().postDataJSON()).toEqual({ sourceText: proposal });
    return route.fulfill({ json: response });
  });
  await page.goto("/");
  await sourceEditor(page).fill(proposal);
  await enableSaving(page);
  await page.getByRole("button", { name: "Analyze Request" }).click();
  const brief = page.getByRole("textbox", { name: "Project brief" });
  await expect(brief).toHaveValue(/Confirmed Developer Deliverables/);
  const generated = await brief.inputValue();
  await brief.fill("Manual client brief");
  const payments = page.getByRole("checkbox", { name: "online payments" });
  await payments.check();
  await expect.poll(async () => (await savedRecord(page))?.content.analysis?.checkedIds.length).toBe(1);

  const saved = await savedRecord(page);
  expect(saved?.content.analysis?.generatedBrief).toBe(generated);
  expect(saved?.content.analysis?.editedBrief).toBe("Manual client brief");
  expect(JSON.stringify(saved)).not.toContain(providerData);
  await page.reload();
  await expect(sourceEditor(page)).toHaveValue(proposal);
  await expect(brief).toHaveValue("Manual client brief");
  await expect(payments).toBeChecked();
  await expect(settings(page).locator("time")).toHaveAttribute("datetime", saved!.savedAt);
  const questionnaire = page.getByRole("region", { name: "Client Questionnaire" });
  await questionnaire.getByRole("button", { name: "Inspect evidence for ten separate pages" }).click();
  await expect(page.getByRole("region", { name: "Evidence Inspector" }).locator("mark")).toHaveText("ten separate pages");
  expect(analysisRequests).toBe(1);

  await sourceEditor(page).fill("Build a different project.");
  await expect(questionnaire).toHaveCount(0);
  await expect.poll(async () => (await savedRecord(page))?.content).toEqual({
    sourceText: "Build a different project.", analysis: null,
  });
  await page.reload();
  await expect(sourceEditor(page)).toHaveValue("Build a different project.");
  await expect(questionnaire).toHaveCount(0);
  expect(analysisRequests).toBe(1);
});

test("saving is off by default and clear, disable and delete require confirmation", async ({ page }) => {
  await page.goto("/");
  const panel = settings(page);
  const toggle = panel.getByRole("checkbox", { name: "Save Workspace on This Device" });
  await expect(panel.getByRole("status")).toHaveText("Local saving is off.");
  await sourceEditor(page).fill("Unsaved request");
  expect(await savedRecord(page)).toBeNull();
  await page.reload();
  await expect(sourceEditor(page)).toHaveValue("");

  await sourceEditor(page).fill("Saved request");
  await enableSaving(page);
  await toggle.click();
  await panel.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(toggle).toBeChecked();
  await toggle.click();
  await panel.getByRole("button", { name: "Confirm Turn Off" }).click();
  await expect(toggle).not.toBeChecked();
  await expect(panel.getByText("Saved local data deleted.")).toBeVisible();
  expect(await savedRecord(page)).toBeNull();
  await expect(sourceEditor(page)).toHaveValue("Saved request");

  await enableSaving(page);
  await panel.getByRole("button", { name: "Delete Saved Local Data" }).click();
  await panel.getByRole("button", { name: "Confirm Delete" }).click();
  await expect(panel.getByText("Saved local data deleted.")).toBeVisible();
  expect(await savedRecord(page)).toBeNull();
  await expect(sourceEditor(page)).toHaveValue("Saved request");

  await enableSaving(page);
  await panel.getByRole("button", { name: "Clear Workspace" }).click();
  await panel.getByRole("button", { name: "Confirm Clear" }).click();
  await expect(panel.getByText("Saved local data deleted.")).toBeVisible();
  await expect(sourceEditor(page)).toHaveValue("");
  expect(await savedRecord(page)).toBeNull();
});

test("a stale browser tab cannot recreate deleted saved data", async ({ context, page }) => {
  await page.goto("/");
  await sourceEditor(page).fill("Original saved request");
  await enableSaving(page);
  const olderTab = await context.newPage();
  await olderTab.goto(page.url());
  await expect(sourceEditor(olderTab)).toHaveValue("Original saved request");

  const panel = settings(page);
  await panel.getByRole("button", { name: "Delete Saved Local Data" }).click();
  await panel.getByRole("button", { name: "Confirm Delete" }).click();
  await expect(panel.getByText("Saved local data deleted.")).toBeVisible();
  await sourceEditor(olderTab).fill("Edit from older tab");
  await expect(settings(olderTab).getByRole("status")).toContainText("Local saving stopped");
  expect(await savedRecord(page)).toBeNull();
});

test("incompatible records are rejected and can be deleted", async ({ page }) => {
  await page.goto("/");
  await expect(settings(page).getByRole("status")).toHaveText("Local saving is off.");
  await savedRecord(page, { id: "current", version: 999, content: { sourceText: "Do not restore this request" } });
  await page.reload();
  await expect(settings(page).getByRole("status")).toContainText("invalid or incompatible");
  await expect(sourceEditor(page)).toHaveValue("");
  await settings(page).getByRole("button", { name: "Delete Saved Local Data" }).click();
  await settings(page).getByRole("button", { name: "Confirm Delete" }).click();
  await expect(settings(page).getByRole("status")).toHaveText("Saved local data deleted.");
  expect(await savedRecord(page)).toBeNull();
});

test("Dexie upgrades the existing database without deleting its project data", async ({ page }) => {
  await page.route("**/legacy-workspace-test", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto("/legacy-workspace-test");
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      // Dexie uses native IndexedDB version 10 for its version 1 schema.
      const opening = indexedDB.open("BriefReadyDB", 10);
      opening.onupgradeneeded = () => {
        const database = opening.result;
        const projects = database.createObjectStore("projects", { keyPath: "id" });
        projects.createIndex("name", "name");
        projects.createIndex("updatedAt", "updatedAt");
        const versions = database.createObjectStore("versions", { keyPath: "id" });
        for (const index of ["projectId", "version", "createdAt"]) versions.createIndex(index, index);
        const audits = database.createObjectStore("audits", { keyPath: "id" });
        for (const index of ["projectId", "action", "createdAt"]) audits.createIndex(index, index);
        projects.add({ id: "legacy-project", name: "Existing local project", createdAt: 1, updatedAt: 1 });
      };
      opening.onsuccess = () => { opening.result.close(); resolve(); };
      opening.onerror = () => reject(opening.error);
    });
  });
  await page.goto("/");
  await expect(settings(page).getByRole("status")).toHaveText("Local saving is off.");
  await enableSaving(page);
  await settings(page).getByRole("button", { name: "Delete Saved Local Data" }).click();
  await settings(page).getByRole("button", { name: "Confirm Delete" }).click();
  await expect(settings(page).getByRole("status")).toHaveText("Saved local data deleted.");
  const legacy = await page.evaluate(async () => {
    return new Promise<string>((resolve, reject) => {
      const opening = indexedDB.open("BriefReadyDB");
      opening.onerror = () => reject(opening.error);
      opening.onsuccess = () => {
        const database = opening.result;
        const transaction = database.transaction("projects");
        const request = transaction.objectStore("projects").get("legacy-project");
        transaction.oncomplete = () => { database.close(); resolve(request.result?.name); };
        transaction.onabort = () => { database.close(); reject(transaction.error); };
      };
    });
  });
  expect(legacy).toBe("Existing local project");
});

test("workspace analysis remains usable without IndexedDB", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => { throw new DOMException("IndexedDB is disabled", "SecurityError"); };
  });
  await page.route(analysisPath, (route) => route.fulfill({ json: response }));
  await page.goto("/");
  await expect(settings(page).getByRole("status")).toContainText("Local storage is unavailable");
  await expect(settings(page).getByRole("checkbox")).toBeDisabled();
  await sourceEditor(page).fill(proposal);
  await page.getByRole("button", { name: "Analyze Request" }).click();
  await expect(page.getByRole("textbox", { name: "Project brief" })).toHaveValue(/Confirmed Developer Deliverables/);
  await settings(page).getByRole("button", { name: "Clear Workspace" }).click();
  await expect(settings(page).getByText(/Saved data cannot be accessed/)).toBeVisible();
  await settings(page).getByRole("button", { name: "Confirm Clear" }).click();
  await expect(sourceEditor(page)).toHaveValue("");
  await expect(page.getByRole("textbox", { name: "Project brief" })).toHaveCount(0);
});

test("a write failure keeps the current session usable and reports the older saved copy", async ({ page }) => {
  await page.goto("/");
  await sourceEditor(page).fill("First saved draft");
  await enableSaving(page);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "workspace") throw new DOMException("Simulated storage quota", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await sourceEditor(page).fill("Current draft in this tab");
  await expect(settings(page).getByRole("status")).toContainText("Local save failed");
  await expect(sourceEditor(page)).toHaveValue("Current draft in this tab");
  expect((await savedRecord(page))?.content.sourceText).toBe("First saved draft");
});
