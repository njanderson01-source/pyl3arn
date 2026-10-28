import { test, expect } from "@playwright/test";
import { onboardFast, setCode, checkAndWait, gotoStep, runAndWait, waitSaved, openTutorTab } from "./helpers";
import { lessons, projects, getLesson } from "../../content/index";
import { glossary } from "../../content/glossary";

// Real offline test: the service worker must be allowed (other specs block it so page.route mocks keep working).
test.use({ serviceWorkers: "allow" });
test.setTimeout(420_000);

test("works offline after one online visit: lessons, Python, exercises, terms, review, progress; AI says offline", async ({ page, context }) => {
  await onboardFast(page);
  await page.goto("/dashboard");
  // Wait for the one-time offline download to finish.
  await expect(page.locator("html[data-offline-ready='1']")).toHaveCount(1, { timeout: 300_000 });
  const info = await page.evaluate(async () => {
    const keys = await caches.keys();
    let n = 0, bytes = 0;
    for (const k of keys) for (const r of await (await caches.open(k)).keys()) { n++; const res = await caches.match(r); bytes += (await res!.clone().arrayBuffer()).byteLength; }
    return { keys, n, mb: +(bytes / 1048576).toFixed(1) };
  });
  console.log("offline cache:", JSON.stringify(info));

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("offline-status")).toContainText("Offline");
  await expect(page.getByTestId("exercise-progress")).toBeVisible();

  // Several lessons, first/middle/last, all render from the saved copy.
  for (const l of [lessons[0], lessons[Math.floor(lessons.length / 2)], lessons[lessons.length - 1]]) {
    await page.goto(`/learn/${l.id}`);
    await expect(page.getByRole("heading", { level: 1 }).first()).toContainText(l.title.slice(0, 12));
  }
  // Client-side navigation through the nav while offline.
  await page.getByRole("link", { name: "Learn" }).first().click();
  await expect(page).toHaveURL(/\/learn$/);

  // Run Python and pass an exercise offline.
  const first = getLesson("first-program")!;
  await gotoStep(page, "first-program", "Exercise");
  await setCode(page, "print(sum(range(10)))");
  await runAndWait(page);
  await expect(page.getByTestId("output").first()).toContainText("45");
  await setCode(page, first.exercise.solution.code);
  await checkAndWait(page);
  await expect(page.getByTestId("grade-banner")).toContainText("All tests passed");
  await page.getByRole("button", { name: /^Mastery check/ }).click();
  const sets = page.locator("fieldset");
  for (let q = 0; q < first.masteryCheck.length; q++) await sets.nth(q).locator(".choice").nth(first.masteryCheck[q].answer).click();
  await page.getByTestId("submit-check").click();
  await expect(page.getByText(/Lesson complete!/).first()).toBeVisible();
  await waitSaved(page);
  await gotoStep(page, "first-program", "Exercise");

  // AI tutor: honest offline message, nothing breaks.
  await openTutorTab(page);
  await expect(page.getByText(/You're offline\. The AI tutor needs an internet connection/)).toBeVisible();
  await page.getByTestId("ask-grok-btn").first().click();
  await expect(page.getByTestId("ask-grok-offline")).toBeVisible();

  // AI Terms, flashcards, review queue.
  await page.goto("/terms");
  await expect(page.getByTestId("terms-practice-card")).toBeVisible();
  await page.goto(`/terms/${glossary[glossary.length - 1].id}`);
  await expect(page.getByTestId("term-title")).toHaveText(glossary[glossary.length - 1].term);
  await page.goto("/terms/practice");
  await expect(page.locator("main")).not.toContainText("wasn't saved for offline");
  await page.goto(`/projects/${projects[projects.length - 1].id}`);
  await expect(page.locator("main")).not.toContainText("wasn't saved for offline");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.goto("/review");
  await expect(page.locator("main")).not.toContainText("wasn't saved for offline");

  // Progress persists across a full offline reload.
  await page.goto("/dashboard");
  await page.reload();
  await expect(page.getByTestId("exercise-progress")).toContainText(`1 of ${lessons.length} lessons completed`);

  await context.setOffline(false);
});
