import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { onboardFast, setCode, runAndWait, checkAndWait, gotoStep, unlockTutor, tutorCode } from "./helpers";

const OUT = process.env.SCREENSHOT_DIR ?? resolve(__dirname, "..", "..", "..", "screenshots");

test("capture Pixel screenshots", async ({ page }, info) => {
  test.skip(info.project.name !== "pixel7" || !process.env.SCREENSHOTS, "screenshots only on demand");
  test.setTimeout(240_000);
  mkdirSync(OUT, { recursive: true });
  await onboardFast(page);
  await gotoStep(page, "first-program", "Exercise");
  await setCode(page, '# Introduce myself\nprint("Hello, I am learning Python.")\nprint("My goal: use Python for AI")\n');
  await checkAndWait(page);
  await page.getByRole("tab", { name: "Tests" }).click().catch(() => {});
  await page.getByTestId("grade-banner").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/04-exercise-feedback.png` });
  // A failing run with a traceback, then a real question about it.
  await setCode(page, '# Introduce myself\nprint("Hello, I am learning Python.")\nprint(goal)\n');
  await runAndWait(page);
  await page.getByRole("tab", { name: "Help" }).click();
  await page.getByRole("tab", { name: "AI Tutor" }).click();
  const gate = page.getByTestId("tutor-access").or(page.getByRole("button", { name: "Give me a hint" })).or(page.getByTestId("tutor-status"));
  await expect(gate.first()).toBeVisible({ timeout: 30_000 });
  if (await page.getByTestId("tutor-access").isVisible() && tutorCode()) await unlockTutor(page);
  if (await page.getByRole("button", { name: "Give me a hint" }).isVisible()) {
    await page.getByPlaceholder("Ask a question…").fill("I get NameError: name 'goal' is not defined on line 3. What does that mean?");
    await page.getByRole("button", { name: "Send" }).click();
  }
  await expect(page.getByTestId("tutor-reply").or(page.getByTestId("tutor-status")).first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Thinking…")).toHaveCount(0, { timeout: 60_000 });
  await page.locator(".tutor").evaluate((el) => el.scrollIntoView({ block: "end" }));
  await page.screenshot({ path: `${OUT}/05-ai-tutor.png` });
  await gotoStep(page, "for-loops", "Learn");
  await page.screenshot({ path: `${OUT}/02-lesson.png` });
  await page.goto("/lab");
  await setCode(page, 'models = ["small", "medium", "large"]\nfor i, m in enumerate(models, start=1):\n    print(f"{i}. {m} model")\nprint(undefined_name)\n');
  await runAndWait(page);
  await expect(page.getByTestId("error-box")).toBeVisible();
  await page.screenshot({ path: `${OUT}/03-code-lab-output.png` });
  await page.goto("/dashboard");
  await page.screenshot({ path: `${OUT}/01-dashboard.png` });
  await page.goto("/projects/text-analyzer");
  await page.getByTestId("decision-lowercase").click();
  await page.screenshot({ path: `${OUT}/06-project.png` });
  await page.goto("/progress");
  await page.screenshot({ path: `${OUT}/07-progress.png`, fullPage: true });
  await page.goto("/settings");
  await page.screenshot({ path: `${OUT}/08-settings.png` });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/learn");
  await page.screenshot({ path: `${OUT}/09-curriculum-dark.png` });
});
