import { test, expect, type Page } from "@playwright/test";
import { onboardFast, gotoStep, STUB } from "./helpers";
import { getLesson } from "../../content/index";

// The tutor's limits are per client IP and in memory, so each test pretends to be a different client.
const asNewClient = (page: Page) => page.context().setExtraHTTPHeaders({ "x-real-ip": `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });
const control = (page: Page, body: object) => page.request.post(`${STUB}/control`, { data: body });

async function openTutor(page: Page) {
  await gotoStep(page, "first-program", "Exercise");
  await page.getByRole("tab", { name: "Help" }).click();
  await page.getByRole("tab", { name: "AI Tutor" }).click();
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
  expect(last.body.max_tokens).toBeLessThanOrEqual(600);

  // Chats are stored on this device only and survive a reload.
  await page.reload();
  await page.getByRole("tab", { name: "Help" }).click();
  await page.getByRole("tab", { name: "AI Tutor" }).click();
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

test("shows an honest unavailable state and the lesson still works", async ({ page }) => {
  await asNewClient(page);
  await onboardFast(page);
  await page.route("**/api/tutor", (route) => route.request().method() === "GET"
    ? route.fulfill({ json: { status: { state: "unavailable", reason: "not_configured", message: "The AI Tutor isn't available right now. Everything else works without it." } } })
    : route.continue());
  await openTutor(page);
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
  for (const v of Object.values(health)) expect(typeof v).toBe("boolean");
});
