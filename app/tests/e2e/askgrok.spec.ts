import { test, expect, type Page } from "@playwright/test";
import { onboardFast, gotoStep, setCode, runAndWait, unlockTutor, tutorCode, openTutorTab, isRemote } from "./helpers";
import { getLesson } from "../../content/index";

const asNewClient = (page: Page) => page.context().setExtraHTTPHeaders({ "x-real-ip": `10.8.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });
const BROKEN = '# Introduce myself\nprint("Hello, I am learning Python.")\nprint(goal)\n';

/** Records window.open calls instead of opening tabs. */
async function captureOpens(page: Page, breakClipboard = false) {
  await page.addInitScript((broken) => {
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = ((url?: string | URL) => { (window as unknown as { __opened: string[] }).__opened.push(String(url)); return null; }) as typeof window.open;
    if (broken) Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new Error("denied")) } });
  }, breakClipboard);
}

async function brokenExercise(page: Page) {
  await onboardFast(page);
  await gotoStep(page, "first-program", "Exercise");
  await setCode(page, BROKEN);
  await runAndWait(page);
  await expect(page.getByTestId("error-box")).toContainText("NameError");
  await openTutorTab(page);
}

test.beforeEach(({}, info) => { test.skip(isRemote || !["desktop", "s25fe"].includes(info.project.name), "desktop + S25 FE, local"); });

test("Ask Grok: works while locked, prompt has lesson/code/traceback and no secrets, opens grok.com prefilled", async ({ page, context }) => {
  const lesson = getLesson("first-program")!;
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await asNewClient(page);
  await captureOpens(page);
  await brokenExercise(page);
  // Locked (no access code yet): Ask Grok is still offered.
  await expect(page.getByTestId("tutor-access")).toBeVisible();
  await expect(page.getByTestId("ask-grok-btn")).toBeVisible();
  // Unlock so a device token exists, then make sure it never ends up in the prompt.
  await unlockTutor(page);
  const token = await page.evaluate(() => localStorage.getItem("python-ai-tutor:tutor-token"));
  expect(token).toBeTruthy();
  await page.getByTestId("ask-grok-btn").click();
  await expect(page.getByTestId("ask-grok-status")).toContainText("Prompt copied");
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain("Socratic Python tutor");
  expect(prompt).toContain("PREDICT");
  expect(prompt).toContain(`Lesson 1 of `);
  expect(prompt).toContain(lesson.title);
  expect(prompt).toContain(lesson.exercise.instructions.slice(0, 30));
  expect(prompt).toContain("print(goal)");
  expect(prompt).toContain("NameError");
  expect(prompt).toMatch(/Hints I've already opened in the app: \d of 3/);
  expect(prompt).toMatch(/Concepts and my current mastery: .+/);
  for (const secret of [token!, tutorCode(), "Bearer", "e2e-stub-key", "e2e-kimi-stub"]) expect(prompt).not.toContain(secret);
  expect(prompt).not.toContain(lesson.exercise.solution.code.trim());
  const opened = await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
  expect(opened).toHaveLength(1);
  expect(opened[0].startsWith("https://grok.com/?q=")).toBe(true);
  expect(opened[0].length).toBeLessThanOrEqual(4000);
  const prefilled = decodeURIComponent(opened[0].split("?q=")[1]);
  expect(prefilled).toContain("print(goal)");
  expect(prefilled).toContain("NameError");
  expect(prefilled).not.toContain(token!);
});

test("Ask Grok: clipboard failure shows a read-only prompt with Select all", async ({ page }) => {
  await asNewClient(page);
  await captureOpens(page, true);
  await brokenExercise(page);
  await page.getByTestId("ask-grok-btn").click();
  await expect(page.getByTestId("ask-grok-status")).toContainText("Couldn't copy automatically");
  const box = page.getByTestId("ask-grok-text");
  await expect(box).toBeVisible();
  await expect(box).toHaveAttribute("readonly", "");
  expect(await box.inputValue()).toContain("NameError");
  await page.getByTestId("ask-grok-select").click();
  const sel = await box.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd, el.value.length]);
  expect(sel[0]).toBe(0);
  expect(sel[1]).toBe(sel[2]);
  expect((await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened))[0]).toMatch(/^https:\/\/grok\.com\//);
});

test("Ask Grok is the recommended alternative when the tutor is unavailable (credit used up)", async ({ page }) => {
  await asNewClient(page);
  await captureOpens(page);
  await page.route("**/api/tutor", (route) => route.request().method() === "GET"
    ? route.fulfill({ json: { status: { state: "unavailable", reason: "budget", message: "The AI Tutor's free credit is used up (or not activated). Hints, lessons and the code lab still work." } } })
    : route.continue());
  await brokenExercise(page);
  const notice = page.getByTestId("tutor-status");
  await expect(notice).toContainText("free credit is used up");
  await expect(notice.getByTestId("ask-grok")).toContainText("Recommended");
});
