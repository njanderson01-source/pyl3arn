import { expect, type Page } from "@playwright/test";

export async function startGuest(page: Page) {
  await page.goto("/");
  await page.getByTestId("guest").click();
  await page.waitForURL("**/onboarding");
}

export async function onboardFast(page: Page) {
  await startGuest(page);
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
