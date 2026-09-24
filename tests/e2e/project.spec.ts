import { test, expect } from "@playwright/test";
import { onboardFast, setCode, checkAndWait } from "./helpers";
import { getProject } from "../../content/index";

test("project milestone: decision required, tests follow the decision, next milestone unlocks", async ({ page }) => {
  const p = getProject("text-analyzer")!;
  const m1 = p.milestones[0];
  await onboardFast(page);
  await page.goto(`/projects/${p.id}`);
  await expect(page.getByTestId("check")).toBeDisabled();
  const alt = m1.decision!.options[1].id;
  await page.getByTestId(`decision-${alt}`).click();
  await expect(page.getByTestId("check")).toBeEnabled({ timeout: 90_000 });
  // The default-option solution fails when the other option was chosen...
  await setCode(page, m1.solution.code);
  await checkAndWait(page);
  await expect(page.getByTestId("grade-banner")).toContainText("tests passed. Keep going");
  // ...and the matching solution passes.
  await setCode(page, m1.altSolutions![alt].code);
  await checkAndWait(page);
  await expect(page.getByTestId("grade-banner")).toContainText("All tests passed");
  await expect(page.getByRole("button", { name: /2\. / })).toBeEnabled();
  await expect(page.getByTestId(`decision-${alt}`)).toBeDisabled();
});

test("complete a whole project, reflect, and see it on the dashboard after reload", async ({ page }) => {
  test.setTimeout(240_000);
  const p = getProject("text-analyzer")!;
  await onboardFast(page);
  await page.goto(`/projects/${p.id}`);
  for (let j = 0; j < p.milestones.length; j++) {
    const m = p.milestones[j];
    if (m.decision) await page.getByTestId(`decision-${m.decision.options[0].id}`).click();
    await setCode(page, m.solution.code);
    await checkAndWait(page);
    await expect(page.getByTestId("grade-banner")).toContainText("All tests passed");
    if (j < p.milestones.length - 1) await page.getByRole("button", { name: "Next milestone →" }).click();
  }
  await expect(page.getByText("Project complete! 🎉")).toBeVisible();
  const final = page.getByLabel(p.reflection);
  await final.fill("I would count lines for chat logs because each message is one line.");
  await final.locator("xpath=following::button[1]").click();
  await expect(page.getByRole("button", { name: "Saved ✓" }).last()).toBeVisible();
  await page.reload();
  await expect(page.getByText("Project complete! 🎉")).toBeVisible();
  await expect(page.getByLabel(p.reflection)).toHaveValue(/count lines/);
  await page.goto("/projects");
  await expect(page.locator("body")).toContainText(/Text Analyzer[\s\S]*(Completed|complete)/i);
});
