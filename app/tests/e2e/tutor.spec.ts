import { test, expect, type Page } from "@playwright/test";
import { onboardFast, gotoStep, STUB, unlockTutor, tutorCode, openTutorTab } from "./helpers";
import { getLesson } from "../../content/index";

// The tutor's limits are per client IP and in memory, so each test pretends to be a different client.
const asNewClient = (page: Page) => page.context().setExtraHTTPHeaders({ "x-real-ip": `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });
const control = (page: Page, body: object) => page.request.post(`${STUB}/control`, { data: body });

async function openTutor(page: Page, unlock = true) {
  await gotoStep(page, "first-program", "Exercise");
  await openTutorTab(page);
  if (unlock) await unlockTutor(page);
}

test.beforeEach(async ({ page }) => { await control(page, { gatewayFail: false }); });

test("stateless tutor: gateway first, client-sent context, no key or solution leaked, daily limit", async ({ page }) => {
  const lesson = getLesson("first-program")!;
  await asNewClient(page);
  await onboardFast(page);
  await openTutor(page);
  await expect(page.getByText(/3 of 3 messages left today/)).toBeVisible();
  await page.getByRole("button", { name: "Give me a hint" }).click();
  await expect(page.getByTestId("tutor-reply").last()).toContainText("STUB TUTOR: Good question!");

  const { last } = await (await page.request.get(`${STUB}/last`)).json();
  expect(last.provider).toBe("gateway");
  expect(last.auth).toBe(true); // server-side credential; the browser never had it
  const sys = last.body.messages.filter((m: { role: string }) => m.role === "system").map((m: { content: string }) => m.content).join("\n");
  expect(sys).toContain("Introduce yourself");
  expect(sys).toContain("NEVER write the complete solution");
  expect(sys).toContain("has NOT unlocked the solution");
  expect(sys).toContain("Encourage prediction");
  expect(sys).toMatch(/Lesson 1 of \d+/);
  expect(JSON.stringify(last.body)).not.toContain(lesson.exercise.solution.code.trim().split("\n").at(-1)!);
  expect(last.body.max_tokens).toBeLessThanOrEqual(800);

  // Chats (and the device's tutor access) are stored on this device only and survive a reload.
  await page.reload();
  await openTutorTab(page);
  await expect(page.getByTestId("tutor-access")).toHaveCount(0);
  await expect(page.getByTestId("tutor-reply").first()).toContainText("STUB TUTOR");

  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Explain the concept" }).click();
    await expect(page.getByTestId("tutor-reply")).toHaveCount(i + 2);
  }
  await expect(page.getByTestId("tutor-status")).toContainText("Daily tutor limit reached");
  expect(await page.content()).not.toContain("e2e-stub-key");
});

test("falls back to Kimi when the gateway fails, with an honest client identity", async ({ page }) => {
  await asNewClient(page);
  await onboardFast(page);
  await control(page, { gatewayFail: true });
  await openTutor(page);
  await page.getByRole("button", { name: "Give me a hint" }).click();
  await expect(page.getByTestId("tutor-reply").last()).toContainText("STUB KIMI");
  const { last } = await (await page.request.get(`${STUB}/last`)).json();
  expect(last.provider).toBe("kimi");
  expect(last.auth).toBe(true);
  expect(last.ua).toMatch(/^python-ai-tutor\//);
  expect(last.body.model).toBe("kimi-for-coding");
});

test("private access code: locked by default, wrong code rejected, right code remembered, forget in Settings", async ({ page }) => {
  await asNewClient(page);
  await onboardFast(page);
  await openTutor(page, false);
  await expect(page.getByTestId("tutor-access")).toContainText("Enter tutor access code");
  await expect(page.getByRole("button", { name: "Give me a hint" })).toHaveCount(0);
  // The API itself refuses without a token.
  const direct = await page.request.post("/api/tutor", { data: { contextKey: "ex:first-program-ex", mode: "hint" } });
  expect(direct.status()).toBe(401);
  await page.getByTestId("tutor-access-code").fill("wrong-code");
  await page.getByTestId("tutor-access-submit").click();
  await expect(page.getByTestId("tutor-access-error")).toContainText("isn't valid");
  await unlockTutor(page);
  await expect(page.getByRole("button", { name: "Give me a hint" })).toBeVisible();
  // Only a signed token is stored, never the code.
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).not.toContain(tutorCode());
  expect(stored).toMatch(/python-ai-tutor:tutor-token/);
  await page.reload();
  await openTutorTab(page);
  await expect(page.getByRole("button", { name: "Give me a hint" })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByTestId("tutor-access-state")).toContainText("remembered");
  await page.getByTestId("forget-tutor-code").click();
  await expect(page.getByTestId("tutor-access-state")).toContainText("No tutor access code");
  await openTutor(page, false);
  await expect(page.getByTestId("tutor-access")).toBeVisible();
  // Lessons and hints still work while locked.
  await page.getByRole("tab", { name: "Hints" }).click();
  await expect(page.getByTestId("hints-panel")).toBeVisible();
});

test("brute force: 5 wrong codes lock this client out, even for the right code", async ({ page }) => {
  await asNewClient(page);
  await onboardFast(page);
  await openTutor(page, false);
  for (let i = 0; i < 5; i++) {
    await page.getByTestId("tutor-access-code").fill(`nope-${i}`);
    await page.getByTestId("tutor-access-submit").click();
    await expect(page.getByTestId("tutor-access-error")).toContainText(i < 4 ? "isn't valid" : "Too many wrong codes");
  }
  await page.getByTestId("tutor-access-code").fill(tutorCode());
  await page.getByTestId("tutor-access-submit").click();
  await expect(page.getByTestId("tutor-access-error")).toContainText("Too many wrong codes");
  await expect(page.getByTestId("tutor-access")).toBeVisible();
});

test("shows an honest unavailable state and the lesson still works", async ({ page }) => {
  await asNewClient(page);
  await onboardFast(page);
  await page.route("**/api/tutor", (route) => route.request().method() === "GET"
    ? route.fulfill({ json: { status: { state: "unavailable", reason: "not_configured", message: "The AI Tutor isn't available right now. Everything else works without it." } } })
    : route.continue());
  await openTutor(page, false);
  await expect(page.getByTestId("tutor-status")).toContainText("AI Tutor unavailable");
  await page.getByRole("tab", { name: "Hints" }).click();
  await expect(page.getByTestId("hints-panel")).toBeVisible();
});

test("tutor API rejects cross-site and malformed requests; health exposes booleans only", async ({ request }) => {
  const evil = await request.post("/api/tutor", { data: { contextKey: "ex:first-program-ex", mode: "hint" }, headers: { Origin: "https://evil.example", "x-real-ip": "10.99.0.1" } });
  expect(evil.status()).toBe(403);
  const bad = await request.post("/api/tutor", { data: { contextKey: "../etc/passwd" }, headers: { "x-real-ip": "10.99.0.2" } });
  expect(bad.status()).toBe(400);
  const text = await request.post("/api/tutor", { data: "hello", headers: { "content-type": "text/plain", "x-real-ip": "10.99.0.3" } });
  expect(text.status()).toBe(415);
  const health = await (await request.get("/api/health")).json();
  expect(health).toMatchObject({ tutor: true, accessCodeConfigured: true });
  for (const v of Object.values(health)) expect(typeof v).toBe("boolean");
});
