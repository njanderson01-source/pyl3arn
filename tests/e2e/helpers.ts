import { expect, type Page } from "@playwright/test";

export const STUB = `http://127.0.0.1:${Number(process.env.E2E_PORT ?? 3200) + 99}`;
export const isRemote = !!process.env.BASE_URL;

/** New learner: landing page → Start → onboarding. (No accounts: everything lives in this browser.) */
export async function startFresh(page: Page) {
  await page.goto("/");
  await page.getByTestId("start").click();
  await page.waitForURL("**/onboarding");
}

export async function onboardFast(page: Page) {
  await startFresh(page);
  await page.getByRole("button", { name: "Write my first program" }).click();
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("Hello, world!");
  await page.getByRole("button", { name: /Nice! Continue/ }).click();
  await page.getByRole("button", { name: /Skip to my dashboard/ }).click();
  await page.waitForURL("**/dashboard");
}

/** Replace the contents of the (first visible) CodeMirror editor. */
export async function setCode(page: Page, code: string, nth = 0) {
  const content = page.locator(".cm-content").nth(nth);
  const tab = page.getByRole("tab", { name: "Code" });
  if (await tab.first().isVisible().catch(() => false)) await tab.first().click();
  await content.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);
  await expect.poll(async () => (await content.innerText()).replace(/\u200b/g, "").trim().length).toBeGreaterThan(0);
}

export async function runAndWait(page: Page) {
  const run = page.getByTestId("run").first();
  await expect(run).toBeEnabled({ timeout: 90_000 });
  await run.click();
  await expect(run).toBeEnabled({ timeout: 30_000 });
}

export async function checkAndWait(page: Page) {
  const btn = page.getByTestId("check").first();
  await expect(btn).toBeEnabled({ timeout: 90_000 });
  await btn.click();
  await expect(page.getByTestId("grade-banner").or(page.getByTestId("error-box")).first()).toBeVisible({ timeout: 40_000 });
}

export async function gotoStep(page: Page, lessonId: string, stepLabel: string) {
  await page.goto(`/learn/${lessonId}`);
  await page.getByRole("button", { name: new RegExp(`^${stepLabel}`) }).click();
  await expect(page.getByTestId("step-title")).toHaveText(stepLabel);
}

/** Waits until the nav's save indicator says everything is stored. */
export async function waitSaved(page: Page) {
  await expect(page.getByTestId("save-state")).toHaveText(/Saved/, { timeout: 15_000 });
}

/** Access code for the private tutor: the local e2e server uses a random per-run code; live runs read it from env (never logged). */
export const tutorCode = () => (isRemote ? process.env.TUTOR_ACCESS_CODE ?? "" : process.env.E2E_TUTOR_ACCESS_CODE ?? "");

/** Enters the tutor access code in the (already open) tutor panel and waits for it to unlock. */
export async function unlockTutor(page: Page, code = tutorCode()) {
  await expect(page.getByTestId("tutor-access")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("tutor-access-code").fill(code);
  await page.getByTestId("tutor-access-submit").click();
  await expect(page.getByTestId("tutor-access")).toBeHidden({ timeout: 30_000 });
}

/** Opens Help → AI Tutor on the current exercise. */
export async function openTutorTab(page: Page) {
  await page.getByRole("tab", { name: "Help" }).click();
  await page.getByRole("tab", { name: "AI Tutor" }).click();
}
