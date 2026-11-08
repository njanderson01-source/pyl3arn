import { test, expect, type Page } from "@playwright/test";
import { onboardFast, setCode, runAndWait, gotoStep, openTutorTab, unlockTutor, isRemote } from "./helpers";

/** Audit edge cases: things that go wrong in real use (and hostile inputs). No real tutor messages are sent. */
const asNewClient = (page: Page) => page.context().setExtraHTTPHeaders({ "x-real-ip": `10.7.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });

test.describe("runner edge cases", () => {
  test.beforeEach(async ({ page }) => { await onboardFast(page); await page.goto("/lab"); });

  test("input() with no Input lines explains the EOFError", async ({ page }) => {
    await setCode(page, 'name = input("Name? ")\nprint(name)\n');
    await page.getByTestId("stdin").fill("");
    await runAndWait(page);
    await expect(page.getByTestId("error-box")).toContainText("EOFError");
    await expect(page.getByTestId("error-box")).toContainText("Input ran out");
  });

  test("a program that monkeypatches the standard library can't break later runs", async ({ page }) => {
    await setCode(page, "import json, os\njson.dumps = lambda *a, **k: 'hacked'\nos.listdir = None\nprint('patched')\n");
    await runAndWait(page);
    await expect(page.getByTestId("output")).toContainText("patched");
    await setCode(page, "import json\nprint(json.dumps({'ok': True}))\n");
    await runAndWait(page);
    await expect(page.getByTestId("output")).toContainText('{"ok": true}');
    await expect(page.getByTestId("error-box")).toHaveCount(0);
  });

  test("print of a single enormous line is capped too", async ({ page }) => {
    await setCode(page, "print('x' * 5_000_000)\n");
    await runAndWait(page);
    await expect(page.getByTestId("error-box")).toContainText("OutputLimitExceeded");
    await setCode(page, "print('still fine')\n");
    await runAndWait(page);
    await expect(page.getByTestId("output")).toContainText("still fine");
  });
});

test.describe("tutor failure states", () => {
  test("network failure: clear message, lesson keeps working, Try again recovers", async ({ page }) => {
    await asNewClient(page);
    await onboardFast(page);
    let offline = true;
    await page.route("**/api/tutor", (route) => (offline ? route.abort("internetdisconnected") : route.continue()));
    await gotoStep(page, "first-program", "Exercise");
    await openTutorTab(page);
    await expect(page.getByTestId("tutor-panel").getByRole("alert")).toContainText("Couldn't reach the tutor");
    offline = false;
    await page.getByTestId("tutor-retry").click();
    await expect(page.getByTestId("tutor-access").or(page.getByRole("button", { name: "Give me a hint" }))).toBeVisible();
    await page.getByRole("tab", { name: "Hints" }).click();
    await expect(page.getByTestId("hints-panel")).toBeVisible();
  });

  test("a forged or expired device token is refused (401) and the access form comes back", async ({ page }) => {
    await asNewClient(page);
    await onboardFast(page);
    await page.evaluate(() => localStorage.setItem("python-ai-tutor:tutor-token", "v1.9999999999.forged.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"));
    await gotoStep(page, "first-program", "Exercise");
    await openTutorTab(page);
    await expect(page.getByTestId("tutor-access")).toBeVisible({ timeout: 30_000 });
    const r = await page.request.post("/api/tutor", { data: { contextKey: "ex:first-program-ex", mode: "hint" }, headers: { authorization: "Bearer v1.9999999999.forged.xyz" } });
    expect(r.status()).toBe(401);
    if (!isRemote) { await unlockTutor(page); await expect(page.getByRole("button", { name: "Give me a hint" })).toBeVisible(); }
  });
});

test("tutor API: oversized, malformed and wrong-method requests are refused without calling a model", async ({ request }) => {
  const ip = { "x-real-ip": "10.98.0.1" };
  const big = await request.post("/api/tutor", { data: JSON.stringify({ contextKey: "ex:first-program-ex", mode: "hint", code: "x".repeat(200_000) }), headers: { ...ip, "content-type": "application/json" } });
  expect(big.status()).toBe(413);
  const badJson = await request.post("/api/tutor", { data: "{not json", headers: { ...ip, "content-type": "application/json" } });
  expect([400, 401]).toContain(badJson.status());
  const bigCode = await request.post("/api/tutor/access", { data: JSON.stringify({ code: "x".repeat(10_000) }), headers: { ...ip, "content-type": "application/json" } });
  expect(bigCode.status()).toBe(413);
  for (const r of [big, bigCode]) {
    const body = await r.text();
    expect(body).not.toMatch(/at \w+ \(|node_modules|\/var\/task|stack/i); // no stack traces or paths
  }
  const put = await request.put("/api/tutor", { data: {} });
  expect([404, 405]).toContain(put.status());
});

test("storage cleared while the app is open: reload starts fresh without crashing", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await onboardFast(page);
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise<void>((res) => { const r = indexedDB.deleteDatabase("python-ai-tutor"); r.onsuccess = r.onerror = r.onblocked = () => res(); });
  });
  await page.reload();
  await page.goto("/");
  await expect(page.getByTestId("start")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("start").click();
  await page.waitForURL("**/onboarding");
  expect(errors).toEqual([]);
});

test("a file far too large to be a backup is refused before it is read", async ({ page }) => {
  await onboardFast(page);
  await page.goto("/settings");
  await page.getByTestId("backup-file").setInputFiles({ name: "huge.json", mimeType: "application/json", buffer: Buffer.alloc(26 * 1024 * 1024, 32) });
  await expect(page.getByText(/too large to be a backup/)).toBeVisible();
  await expect(page.getByTestId("restore-confirm")).toHaveCount(0);
});
