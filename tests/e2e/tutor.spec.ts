import { test, expect } from "@playwright/test";
import { onboardFast, gotoStep } from "./helpers";
import { getLesson } from "../../content/index";

const STUB = `http://127.0.0.1:${Number(process.env.E2E_PORT ?? 3200) + 99}`;

test("AI tutor: server-built context, no key or solution leaked, daily limit enforced", async ({ page, request }) => {
  const lesson = getLesson("first-program")!;
  await onboardFast(page);
  await gotoStep(page, "first-program", "Exercise");
  await page.getByRole("tab", { name: "Help" }).click();
  await page.getByRole("tab", { name: "AI Tutor" }).click();
  await expect(page.getByText(/3 of 3 messages left today/)).toBeVisible();
  await page.getByRole("button", { name: "Give me a hint" }).click();
  await expect(page.getByText(/STUB TUTOR: Good question!/)).toBeVisible();

  const last = await (await request.get(`${STUB}/last`)).json();
  expect(last.last.auth).toBe(true); // server-side key used; never sent from the browser
  const sys = last.last.body.messages.filter((m: { role: string }) => m.role === "system").map((m: { content: string }) => m.content).join("\n");
  expect(sys).toContain("Introduce yourself");
  expect(sys).toContain("NEVER write the complete solution");
  expect(sys).toContain("has NOT unlocked the solution");
  expect(JSON.stringify(last.last.body)).not.toContain(lesson.exercise.solution.code.trim().split("\n").at(-1)!);
  expect(last.last.body.max_tokens).toBeLessThanOrEqual(600);

  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Explain the concept" }).click();
    await expect(page.locator(".msg-assistant")).toHaveCount(i + 2);
  }
  await expect(page.getByTestId("tutor-status")).toContainText("Daily tutor limit reached");
  // The browser never saw a key.
  const html = await page.content();
  expect(html).not.toContain("e2e-stub-key");
});
