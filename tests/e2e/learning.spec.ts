import { test, expect } from "@playwright/test";
import { onboardFast, setCode, checkAndWait, gotoStep } from "./helpers";
import { getLesson } from "../../content/index";

const lesson = getLesson("first-program")!;

test("exercise: tests grade, hints unlock in order, solution gated, pass recorded", async ({ page }) => {
  await onboardFast(page);
  await gotoStep(page, "first-program", "Exercise");
  // Starter fails.
  await checkAndWait(page);
  await expect(page.getByTestId("grade-banner")).toContainText(/0 of \d+ tests passed|tests passed/);
  await expect(page.getByTestId("tests-panel").locator("li.fail").first()).toBeVisible();

  // Hints: progressive, solution only after all 3 hints (+ an attempt, which we have).
  await page.getByRole("tab", { name: "Help" }).click();
  await expect(page.getByRole("button", { name: /Reveal solution/ })).toHaveCount(0);
  for (const n of [1, 2, 3]) {
    await page.getByRole("button", { name: new RegExp(`Show Hint ${n}`) }).click();
    await expect(page.locator(".hint")).toHaveCount(n);
  }
  await expect(page.getByRole("button", { name: /Reveal solution/ })).toBeVisible();

  // Pass with the correct program.
  await setCode(page, lesson.exercise.solution.code);
  await checkAndWait(page);
  await expect(page.getByTestId("grade-banner")).toContainText("All tests passed");
});

test("mastery check is graded and completes the lesson", async ({ page }) => {
  await onboardFast(page);
  await gotoStep(page, "first-program", "Exercise");
  await setCode(page, lesson.exercise.solution.code);
  await checkAndWait(page);
  await expect(page.getByTestId("grade-banner")).toContainText("All tests passed");
  await page.getByRole("button", { name: /^Mastery check/ }).click();
  const sets = page.locator("fieldset");
  for (let q = 0; q < lesson.masteryCheck.length; q++) {
    await sets.nth(q).locator(".choice").nth(lesson.masteryCheck[q].answer).click();
  }
  await page.getByTestId("submit-check").click();
  await expect(page.getByText(/Check passed!/)).toBeVisible();
  await expect(page.getByText(/Lesson complete!/).first()).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByTestId("exercise-progress")).toContainText("1 of 30 lessons completed");
});

test("prediction step reveals the answer and can run the code", async ({ page }) => {
  await onboardFast(page);
  await gotoStep(page, "first-program", "Predict");
  await page.getByRole("radio").nth(lesson.prediction.answer).click();
  await page.getByRole("button", { name: "Lock in my prediction" }).click();
  await expect(page.getByText("Correct! ✓")).toBeVisible();
  await page.getByRole("button", { name: /Run it to see/ }).click();
  await expect(page.locator(".output").last()).toContainText("C D", { timeout: 60_000 });
});
