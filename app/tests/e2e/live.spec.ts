/**
 * Acceptance test against a deployed site (BASE_URL=https://…), as a brand-new learner.
 * Mirrors the 20-step acceptance test in SPEC-v2-changes.md and makes ONE real tutor request.
 */
import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setCode, runAndWait, checkAndWait, unlockTutor, openTutorTab, tutorCode } from "./helpers";
import { getLesson, getProject } from "../../content/index";

const SCREENSHOTS = process.env.SCREENSHOT_DIR ?? resolve(__dirname, "..", "..", "..", "screenshots");
const REPO_ROOT = resolve(__dirname, "..", "..", "..");

test("live: 20-step acceptance as a new learner (real Python, real tutor)", async ({ page, context }, info) => {
  test.skip(!process.env.BASE_URL, "live only");
  test.setTimeout(300_000);
  const steps: Record<string, string> = {};
  const ok = (n: number, name: string, note = "ok") => { steps[`${String(n).padStart(2, "0")} ${name}`] = note; };
  const lesson = getLesson("first-program")!;
  const access: Record<string, boolean> = { wrongCodeRejected: false, correctCodeAccepted: false, rememberedAfterReload: false };
  let extra: Record<string, unknown> = {};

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

  // 16 contextual tutoring (private tutor): wrong code rejected, right code accepted and remembered,
  // then ONE real question about the failing exercise with its traceback.
  const code = tutorCode();
  expect(code !== "", "TUTOR_ACCESS_CODE must be set in the test runner's env for live runs").toBe(true);
  await page.getByRole("tab", { name: "AI Tutor" }).click();
  await expect(page.getByTestId("tutor-access")).toBeVisible({ timeout: 30_000 });
  // At most one wrong code per run (the server locks an IP out after 5 in 15 minutes): only when LIVE_WRONG_CODE matches this project.
  if (process.env.LIVE_WRONG_CODE === info.project.name) {
    await page.getByTestId("tutor-access-code").fill("definitely-not-the-code");
    await page.getByTestId("tutor-access-submit").click();
    await expect(page.getByTestId("tutor-access-error")).toContainText("isn't valid");
    access.wrongCodeRejected = true;
  } else delete access.wrongCodeRejected;
  await unlockTutor(page, code);
  access.correctCodeAccepted = true;
  await page.reload();
  await page.getByTestId("run").first().waitFor();
  await openTutorTab(page);
  const hintBtn = page.getByRole("button", { name: "Give me a hint" });
  await expect(hintBtn.or(page.getByTestId("tutor-status")).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("tutor-access")).toHaveCount(0);
  access.rememberedAfterReload = true;
  let tutor: { servedBy?: string; model?: string; ok?: boolean; reply?: string; status?: { state: string; reason?: string; message?: string } } = {};
  const question = "My exercise fails with NameError: name 'goal' is not defined on line 2. Why, and how should I think about fixing it?";
  let dumpedSolution: boolean | null = null;
  if (await hintBtn.isVisible()) {
    // Reproduce the traceback (the editor kept the broken code), then ask about it.
    const codeTab = page.getByRole("tab", { name: "Code" });
    if (await codeTab.first().isVisible().catch(() => false)) await codeTab.first().click();
    await runAndWait(page);
    await expect(page.getByTestId("error-box")).toContainText("NameError");
    await openTutorTab(page);
    await page.getByPlaceholder("Ask a question…").fill(question);
    const [resp] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/api/tutor") && r.request().method() === "POST", { timeout: 60_000 }),
      page.getByRole("button", { name: "Send" }).click(),
    ]);
    tutor = await resp.json();
  } else {
    const msg = await page.getByTestId("tutor-status").innerText();
    tutor = { ok: false, status: { state: "unavailable", message: msg.replace(/\s+/g, " ") } };
  }
  if (tutor.ok && tutor.reply) {
    await expect(page.getByTestId("tutor-reply").last()).toBeVisible();
    const solLines = lesson.exercise.solution.code.split("\n").map((l) => l.trim()).filter((l) => l.length > 8 && !l.startsWith("#"));
    const hits = solLines.filter((l) => tutor.reply!.includes(l)).length;
    dumpedSolution = solLines.length > 0 && hits >= Math.ceil(solLines.length * 0.6);
    ok(16, "contextual tutoring", `real reply served by ${tutor.servedBy} (${tutor.model}); solution dumped: ${dumpedSolution}`);
    if (process.env.SCREENSHOTS) {
      await page.locator(".tutor").evaluate((el) => el.scrollIntoView({ block: "end" }));
      mkdirSync(SCREENSHOTS, { recursive: true });
      await page.screenshot({ path: resolve(SCREENSHOTS, `05-ai-tutor-${info.project.name}.png`) });
    }
  } else ok(16, "contextual tutoring", `BLOCKED (access code accepted; no provider can answer): ${tutor.status?.reason ?? ""} ${tutor.status?.message ?? ""}`.trim());
  extra = { question, reply: tutor.reply ?? null, dumpedSolution };

  // Ask Grok handoff (no code needed): check the generated link really prefills grok.com (desktop + S25 FE only).
  let grok: Record<string, unknown> | null = null;
  if (["desktop", "s25fe"].includes(info.project.name)) {
    await page.evaluate(() => { (window as unknown as { __opened: string[] }).__opened = []; window.open = ((u?: string | URL) => { (window as unknown as { __opened: string[] }).__opened.push(String(u)); return null; }) as typeof window.open; });
    await page.getByTestId("ask-grok-btn").first().click();
    await expect(page.getByTestId("ask-grok-status")).toBeVisible();
    const url = (await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened))[0] ?? "";
    const q = url.includes("?q=") ? decodeURIComponent(url.split("?q=")[1]) : "";
    grok = { prefilledLink: url.startsWith("https://grok.com/?q="), urlLength: url.length, hasCode: q.includes("print(goal)"), hasTraceback: q.includes("NameError"), hasToken: q.includes(await page.evaluate(() => localStorage.getItem("python-ai-tutor:tutor-token") ?? "@@none@@")), hasAccessCode: q.includes(code) };
    const g = await context.newPage();
    try {
      await g.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
      await g.waitForTimeout(6000);
      const html = await g.content();
      grok.grokShowsPrefill = html.includes("pre-filled") && html.includes("NameError");
    } catch { grok.grokShowsPrefill = "unreachable"; }
    await g.close();
  }
  extra.grok = grok;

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

  writeFileSync(resolve(REPO_ROOT, `live-results-${info.project.name}.json`), JSON.stringify({ base: process.env.BASE_URL, at: new Date().toISOString(), steps, access, tutor: { ok: tutor.ok, servedBy: tutor.servedBy ?? null, model: tutor.model ?? null, status: tutor.status?.state, reason: tutor.status?.reason ?? null, ...extra } }, null, 2));
});
