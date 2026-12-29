import { expect, test } from "@playwright/test";

test("browser documents and rejected API requests have baseline security headers", async ({ page, request }) => {
  const response = await page.goto("/");
  expect(response?.headers()).toMatchObject({
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": expect.stringContaining("clipboard-write=(self)"),
  });
  for (const path of ["/api/analyze", "/api/extract"]) {
    const forbidden = await request.post(path, {
      headers: { Origin: "https://fixture.invalid" },
      data: { sourceText: "Build a project." },
    });
    expect(forbidden.status()).toBe(403);
    expect(forbidden.headers()).toMatchObject({ "cache-control": "no-store", "x-content-type-options": "nosniff" });
    expect(forbidden.headers()["access-control-allow-origin"]).toBeUndefined();
  }
});

test("production CSP uses a fresh nonce and permits workspace hydration without violations", async ({ page }) => {
  test.skip(process.env.PLAYWRIGHT_PRODUCTION !== "1", "Run the suite against the production build to check nonce CSP.");
  await page.addInitScript(() => {
    const violations: string[] = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      violations.push(`${event.effectiveDirective}: ${event.blockedURI}`);
      document.documentElement.setAttribute("data-csp-violations", violations.join(", "));
    });
  });
  const initial = await page.goto("/");
  const csp = initial?.headers()["content-security-policy"];
  const nonce = /script-src 'nonce-([^']+)' 'strict-dynamic'/.exec(csp ?? "")?.[1];
  expect(nonce).toBeTruthy();
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("connect-src 'self'");
  expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/);
  expect(initial?.headers()["cache-control"]).toContain("no-store");
  expect(await page.locator("script[nonce]").first().evaluate((script) => (script as HTMLScriptElement).nonce)).toBe(nonce);

  await page.getByRole("button", { name: "Load Example Request" }).click();
  const source = page.getByRole("textbox", { name: "Client request" });
  await expect(source).toHaveValue(/e-commerce website/);
  const analysis = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/analyze");
  await page.getByRole("button", { name: "Analyze Request" }).click();
  expect((await analysis).status()).toBe(200);
  await expect(page.getByRole("region", { name: "Client Questionnaire" })).toBeVisible();
  await expect(page.getByText("Showing deterministic results only.")).toBeVisible();
  expect(await page.locator("html").getAttribute("data-csp-violations")).toBeNull();
  const refreshed = await page.reload();
  expect(refreshed?.headers()["content-security-policy"]).not.toContain(nonce);
});
