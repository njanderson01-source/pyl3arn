/**
 * Acceptance test against a deployed site (BASE_URL=https://…), as a brand-new learner.
 * Mirrors the 20-step acceptance test in SPEC-v2-changes.md and makes ONE real tutor request.
 */
import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { setCode, runAndWait, checkAndWait } from "./helpers";
import { getLesson, getProject } from "../../content/index";

test("live: 20-step acceptance as a new learner (real Python, real tutor)", async ({ page, context }, info) => {
  test.skip(!process.env.BASE_URL, "live only");
  test.setTimeout(300_000);
  const steps: Record<string, string> = {};
  const ok = (n: number, name: string, note = "ok") => { steps[`${String(n).padStart(2, "0")} ${name}`] = note; };
  const lesson = getLesson("first-program")!;

  // 1–3 open, understand, start
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("main")).toContainText(/Python/);
  ok(1, "open app"); ok(2, "understand what it is");
  await page.getByTestId("start").click();
  await page.waitForURL("**/onboarding");
  await page.getByRole("button", { name: "Write my first program" }).click();
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("Hello, world!");
  await page.getByRole("button", { name: /Nice! Continue/ }).click();
  await page.getByRole("button", { name: /start lesson 1/ }).click();
  await page.waitForURL("**/learn/first-program**");
  ok(3, "start learning");

  // 4 work through the lesson steps up to the exercise
  for (let i = 0; i < 4; i++) await page.getByTestId("next-step").click();
  await expect(page.getByTestId("step-title")).toHaveText("Example");
  // 5–8 open code, modify, execute, see real output
  await setCode(page, 'print("Hi from the live site")\nprint(6 * 7)\n');
  await runAndWait(page);
  await expect(page.getByTestId("output")).toContainText("Hi from the live site");
  await expect(page.getByTestId("output")).toContainText("42");
  ok(4, "work through lesson"); ok(5, "open code"); ok(6, "modify code"); ok(7, "execute"); ok(8, "see real output");

  // 9–11 make an error, see the real error, understand it
  await page.getByRole("button", { name: /^Exercise/ }).click();
  await setCode(page, 'print("Hello, I am learning Python.")\nprint(goal)\n');
  await runAndWait(page);
  await expect(page.getByTestId("error-box")).toContainText("NameError");
  await expect(page.getByTestId("error-box")).toContainText("line 2");
  await expect(page.getByTestId("error-box")).toContainText(/what this means/);
  ok(9, "make an error"); ok(10, "see real error"); ok(11, "understand/debug (error explanation)");

  // 13 automated validation (failing), 14 hint
  await checkAndWait(page);
  await expect(page.getByTestId("tests-panel").locator("li.fail").first()).toBeVisible();
  await page.getByRole("tab", { name: "Help" }).click();
  await page.getByRole("button", { name: /Show Hint 1/ }).click();
  await expect(page.locator(".hint")).toHaveCount(1);
  ok(14, "get a hint");

  // 16 contextual tutoring: one real request
  await page.getByRole("tab", { name: "AI Tutor" }).click();
  let tutor: { servedBy?: string; ok?: boolean; status?: { state: string; reason?: string; message?: string } } = {};
  const readyOrNot = page.getByRole("button", { name: "Give me a hint" }).or(page.getByTestId("tutor-status"));
  await expect(readyOrNot.first()).toBeVisible();
  if (await page.getByRole("button", { name: "Give me a hint" }).isVisible()) {
    const [resp] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/api/tutor") && r.request().method() === "POST", { timeout: 60_000 }),
      page.getByRole("button", { name: "Give me a hint" }).click(),
    ]);
    tutor = await resp.json();
    if (tutor.ok) {
      await expect(page.getByTestId("tutor-reply").last()).toBeVisible();
      ok(16, "contextual tutoring", `real reply served by ${tutor.servedBy}`);
    } else ok(16, "contextual tutoring", `BLOCKED: ${tutor.status?.reason}: ${tutor.status?.message}`);
  } else {
    const msg = await page.getByTestId("tutor-status").innerText();
    tutor = { ok: false, status: { state: "unavailable", message: msg } };
    ok(16, "contextual tutoring", `BLOCKED: ${msg}`);
  }

  // 12 complete the exercise, 13 automated validation (passing)
  await setCode(page, lesson.exercise.solution.code);
  await checkAndWait(page);
  await expect(page.getByTestId("grade-banner")).toContainText("All tests passed");
  ok(12, "complete exercise"); ok(13, "automated validation");

  // finish the lesson with the mastery check
  await page.getByRole("button", { name: /^Mastery check/ }).click();
  const sets = page.locator("fieldset");
  for (let q = 0; q < lesson.masteryCheck.length; q++) await sets.nth(q).locator(".choice").nth(lesson.masteryCheck[q].answer).click();
  await page.getByTestId("submit-check").click();
  await expect(page.getByText(/Lesson complete!/).first()).toBeVisible();

  // 15 use a project
  const p = getProject("text-analyzer")!;
  const m1 = p.milestones[0];
  await page.goto(`/projects/${p.id}`);
  if (m1.decision) await page.getByTestId(`decision-${m1.decision.options[0].id}`).click();
  await setCode(page, m1.solution.code);
  await checkAndWait(page);
  await expect(page.getByTestId("grade-banner")).toContainText("All tests passed");
  ok(15, "use a project");

  // 17 meaningful progress
  await page.goto("/dashboard");
  await expect(page.getByTestId("exercise-progress")).toContainText("1 of 30 lessons completed");
  await expect(page.locator("main")).toContainText(p.title);
  ok(17, "meaningful progress");

  // 18–20 leave, return, continue (close the tab; open a new one in the same browser profile)
  await page.close();
  ok(18, "leave");
  const again = await context.newPage();
  await again.goto("/");
  await again.waitForURL("**/dashboard");
  await expect(again.getByTestId("exercise-progress")).toContainText("1 of 30 lessons completed");
  ok(19, "return (progress restored from this browser)");
  const before = again.url();
  await again.getByTestId("next-step").getByRole("link").click();
  await again.waitForURL((u) => u.toString() !== before);
  await expect(again.locator("main")).toBeVisible();
  ok(20, "continue");

  writeFileSync(`/workspace/pytutor/live-results-${info.project.name}.json`, JSON.stringify({ base: process.env.BASE_URL, at: new Date().toISOString(), steps, tutor: { ok: tutor.ok, servedBy: tutor.servedBy ?? null, status: tutor.status?.state, reason: tutor.status?.reason ?? null } }, null, 2));
});
