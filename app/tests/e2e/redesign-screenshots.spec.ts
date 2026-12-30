/**
 * Before/after screenshots for the visual redesign. Runs only with REDESIGN_SHOTS=before|after,
 * on the S25 FE and desktop profiles, locally or against BASE_URL. Never sends a tutor message.
 */
import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { onboardFast, setCode, runAndWait, checkAndWait, gotoStep, unlockTutor, tutorCode, openTutorTab } from "./helpers";
import { getLesson } from "../../content/index";

const PHASE = process.env.REDESIGN_SHOTS;
const SCHEME = (process.env.REDESIGN_SCHEME ?? "dark") as "dark" | "light";
const OUT = process.env.REDESIGN_OUT ?? resolve(__dirname, "..", "..", "..", "screenshots", "redesign");

test("redesign screenshots", async ({ page }, info) => {
  test.skip(!PHASE || !["s25fe", "desktop"].includes(info.project.name), "on demand, S25 FE + desktop");
  test.setTimeout(240_000);
  mkdirSync(OUT, { recursive: true });
  await page.emulateMedia({ colorScheme: SCHEME });
  const shot = (name: string, fullPage = false) => page.screenshot({ path: `${OUT}/${PHASE}-${info.project.name}-${SCHEME}-${name}.png`, fullPage });
  const lesson = getLesson("first-program")!;

  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await shot("00-landing");
  // Comparison frames at 1440×900 desktop and 412×915 phone.
  const vp = page.viewportSize()!;
  const cmp = async (name: string) => {
    if (info.project.name === "desktop") await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(400);
    await shot(`cmp-${name}`);
    await page.setViewportSize(vp);
  };
  await cmp("landing");
  await onboardFast(page);
  await page.waitForTimeout(500);
  await shot("01-dashboard");

  await gotoStep(page, "for-loops", "Learn");
  await shot("02-lesson");

  await page.goto("/lab");
  await setCode(page, 'models = ["small", "medium", "large"]\nfor i, name in enumerate(models, start=1):\n    print(f"{i}. {name} model")\nprint(len(models) * 2)\n');
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("large model");
  await shot("03-editor-output");

  await gotoStep(page, "first-program", "Exercise");
  await setCode(page, '# Introduce myself\nprint("Hello, I am learning Python.")\nprint(goal)\n');
  await checkAndWait(page);
  await page.getByRole("tab", { name: "Tests" }).click().catch(() => {});
  await shot("04-exercise-fail");

  await setCode(page, lesson.exercise.solution.code);
  await checkAndWait(page);
  await expect(page.getByTestId("grade-banner")).toContainText("All tests passed");
  await page.getByRole("tab", { name: "Tests" }).click().catch(() => {});
  await page.getByTestId("grade-banner").scrollIntoViewIfNeeded();
  await shot("05-exercise-pass");

  await openTutorTab(page);
  const gate = page.getByTestId("tutor-access").or(page.getByRole("button", { name: "Give me a hint" })).or(page.getByTestId("tutor-status"));
  await expect(gate.first()).toBeVisible({ timeout: 30_000 });
  if (await page.getByTestId("tutor-access").isVisible() && tutorCode()) await unlockTutor(page);
  await page.getByTestId("tutor-panel").scrollIntoViewIfNeeded();
  await shot("06-tutor-panel");

  await page.goto("/settings");
  await expect(page.locator("h1")).toHaveText("Settings");
  await shot("07-settings");

  await page.goto("/learn");
  await shot("08-curriculum");

  await page.goto("/dashboard");
  await expect(page.getByTestId("next-step")).toBeVisible();
  await cmp("dashboard");
});
