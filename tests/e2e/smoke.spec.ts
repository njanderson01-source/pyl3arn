import { test, expect } from "@playwright/test";
import { onboardFast } from "./helpers";

test("guest onboarding runs a first Python program", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await onboardFast(page);
  await expect(page.getByTestId("next-step")).toBeVisible();
  expect(errors.filter((e) => !/favicon/.test(e))).toEqual([]);
});
