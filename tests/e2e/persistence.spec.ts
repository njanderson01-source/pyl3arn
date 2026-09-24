import { test, expect, chromium } from "@playwright/test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onboardFast, setCode, runAndWait, waitSaved, startFresh } from "./helpers";

test("progress, code and settings survive a reload (IndexedDB, no account)", async ({ page }) => {
  await onboardFast(page);
  await page.goto("/lab");
  await setCode(page, `# reload marker\nprint("kept")\n`);
  await expect(page.getByTestId("runner-status")).toHaveText("Saved", { timeout: 15_000 });
  await page.goto("/settings");
  await expect(page.getByTestId("storage-backend")).toHaveText(/IndexedDB/);
  await page.getByTestId("theme").selectOption("dark");
  await waitSaved(page);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/");
  await page.waitForURL("**/dashboard"); // onboarded learners skip the landing page
  await page.goto("/lab");
  await expect(page.locator(".cm-content").first()).toContainText("# reload marker");
});

test("progress survives closing and reopening the browser (same profile)", async ({ baseURL }, info) => {
  const dir = mkdtempSync(join(tmpdir(), "pytutor-profile-"));
  const u = info.project.use;
  const opts = { channel: "chrome", baseURL, viewport: u.viewport, isMobile: u.isMobile, hasTouch: u.hasTouch, userAgent: u.userAgent, deviceScaleFactor: u.deviceScaleFactor };
  try {
    let ctx = await chromium.launchPersistentContext(dir, opts);
    let page = ctx.pages()[0] ?? await ctx.newPage();
    await onboardFast(page);
    await page.goto("/lab");
    await setCode(page, `# browser restart marker\nprint(1)\n`);
    await expect(page.getByTestId("runner-status")).toHaveText("Saved", { timeout: 15_000 });
    await waitSaved(page);
    await ctx.close();

    ctx = await chromium.launchPersistentContext(dir, opts);
    page = ctx.pages()[0] ?? await ctx.newPage();
    await page.goto("/");
    await page.waitForURL("**/dashboard");
    await page.goto("/lab");
    await expect(page.locator(".cm-content").first()).toContainText("# browser restart marker");
    await ctx.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("backup: download, reset, restore round-trip with confirmation", async ({ page }) => {
  await onboardFast(page);
  await page.goto("/lab");
  await setCode(page, `# backup marker\nprint("from backup")\n`);
  await expect(page.getByTestId("runner-status")).toHaveText("Saved", { timeout: 15_000 });
  await page.goto("/settings");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("backup-download").click()]);
  expect(download.suggestedFilename()).toMatch(/^python-ai-tutor-backup-\d{4}-\d\d-\d\d-\d{4}\.json$/);
  const file = await download.path();
  const backup = JSON.parse(readFileSync(file, "utf8"));
  expect(backup).toMatchObject({ format: "python-ai-tutor-backup", formatVersion: 1 });
  expect(backup.sha256).toMatch(/^[0-9a-f]{64}$/);

  await page.getByTestId("reset-confirm").fill("RESET");
  await page.getByTestId("reset").click();
  await expect(page.getByText("Progress reset.")).toBeVisible();
  await page.goto("/lab");
  await expect(page.locator(".cm-content").first()).not.toContainText("# backup marker");

  await page.goto("/settings");
  await page.getByTestId("backup-file").setInputFiles(file);
  await expect(page.getByTestId("restore-confirm")).toBeVisible();
  await expect(page.getByTestId("restore-confirm")).toContainText("saved code files");
  await page.getByTestId("restore-yes").click();
  await expect(page.getByText(/Backup restored/)).toBeVisible();
  await page.goto("/lab");
  await expect(page.locator(".cm-content").first()).toContainText("# backup marker");
});

test("corrupted or tampered backups are rejected and nothing changes", async ({ page }) => {
  await onboardFast(page);
  await page.goto("/settings");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("backup-download").click()]);
  const good = JSON.parse(readFileSync(await download.path(), "utf8"));
  const cases: [string, string, RegExp][] = [
    ["broken.json", "{ this is not json", /isn't valid JSON/],
    ["other.json", JSON.stringify({ hello: "world" }), /isn't a Python for AI Tutor backup/],
    ["tampered.json", JSON.stringify({ ...good, state: { ...good.state, onboarded: false } }), /integrity check/],
    ["future.json", JSON.stringify({ ...good, formatVersion: 99 }), /newer version/],
  ];
  for (const [name, text, msg] of cases) {
    await page.getByTestId("backup-file").setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(text) });
    await expect(page.getByText(msg)).toBeVisible();
    await expect(page.getByTestId("restore-confirm")).toHaveCount(0);
  }
  await page.goto("/");
  await page.waitForURL("**/dashboard"); // still onboarded: nothing was replaced
});

test("reset requires typing RESET", async ({ page }) => {
  await onboardFast(page);
  await page.goto("/lab");
  await setCode(page, "# will be reset\n");
  await expect(page.getByTestId("runner-status")).toHaveText("Saved", { timeout: 15_000 });
  await page.goto("/settings");
  await expect(page.getByTestId("reset")).toBeDisabled();
  await page.getByTestId("reset-confirm").fill("reset");
  await expect(page.getByTestId("reset")).toBeDisabled();
  await page.getByTestId("reset-confirm").fill("RESET");
  await page.getByTestId("reset").click();
  await expect(page.getByText("Progress reset.")).toBeVisible();
  await page.goto("/lab");
  await runAndWait(page);
  await expect(page.locator(".cm-content").first()).not.toContainText("# will be reset");
});

test("storage blocked (private mode etc.): honest warning, app still usable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { value: { open() { throw new DOMException("blocked by test", "SecurityError"); } }, configurable: true });
    Storage.prototype.setItem = function () { throw new DOMException("blocked by test", "SecurityError"); };
  });
  await startFresh(page);
  await expect(page.getByTestId("storage-memory")).toBeVisible();
  await expect(page.getByTestId("storage-memory")).toContainText(/lost when you close this tab/);
  await page.getByRole("button", { name: "Write my first program" }).click();
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("Hello, world!");
  await page.goto("/settings");
  await expect(page.getByTestId("storage-backend")).toHaveText(/Temporary memory/);
});

test("save failure (e.g. storage full) shows an error with a working Retry", async ({ page }) => {
  await page.addInitScript(() => {
    // Force the localStorage backend, then make writes fail on demand.
    Object.defineProperty(window, "indexedDB", { value: undefined, configurable: true });
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if ((window as unknown as { __failWrites?: boolean }).__failWrites && k.startsWith("python-ai-tutor")) throw new DOMException("quota (test)", "QuotaExceededError");
      return real.call(this, k, v);
    };
  });
  await onboardFast(page);
  await page.goto("/settings");
  await expect(page.getByTestId("storage-backend")).toHaveText(/localStorage/);
  await page.evaluate(() => { (window as unknown as { __failWrites: boolean }).__failWrites = true; });
  await page.getByTestId("theme").selectOption("dark");
  await expect(page.getByTestId("storage-error")).toBeVisible();
  await expect(page.getByTestId("save-state")).toContainText("Not saved");
  await page.evaluate(() => { (window as unknown as { __failWrites: boolean }).__failWrites = false; });
  await page.getByTestId("storage-retry").click();
  await expect(page.getByTestId("storage-error")).toHaveCount(0);
  await waitSaved(page);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
