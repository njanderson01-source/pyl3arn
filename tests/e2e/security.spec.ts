import { test, expect } from "@playwright/test";
import { onboardFast, setCode, runAndWait } from "./helpers";
import { getLesson } from "../../content/index";

test("session cookie is httpOnly + SameSite and invisible to scripts", async ({ page, context }) => {
  await onboardFast(page);
  const cookies = await context.cookies();
  const s = cookies.find((c) => c.name === "pt_session")!;
  expect(s.httpOnly).toBe(true);
  expect(s.sameSite).toBe("Lax");
  expect(await page.evaluate(() => document.cookie)).not.toContain("pt_session");
});

test("worker has no network APIs; Python cannot reach the browser or the internet", async ({ page }) => {
  await onboardFast(page);
  await page.goto("/lab");
  await expect(page.getByTestId("run")).toBeEnabled({ timeout: 90_000 });
  const probe = await page.evaluate(() => (window as unknown as { __pyRunner: { probe(): Promise<Record<string, string>> } }).__pyRunner.probe());
  expect(probe).toMatchObject({ fetch: "undefined", xhr: "undefined", ws: "undefined", importScripts: "undefined", cookie: "undefined" });

  await setCode(page, [
    "import sys",
    "try:",
    "    import js",
    "    print('js imported directly')",
    "except ImportError as e:",
    "    print('BLOCKED', e)",
    "try:",
    "    import pyodide.http",
    "    print('pyodide.http imported')",
    "except ImportError:",
    "    print('BLOCKED pyodide.http')",
    "# A determined learner removes the import blocker and tries to escape:",
    "sys.meta_path[:] = [m for m in sys.meta_path if type(m).__name__ != '_ImportBlocker']",
    "for name in ['fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'EventSource']:",
    "    try:",
    "        import js",
    "        v = getattr(js, name, None)",
    "        print(name, 'available' if v is not None and str(v) != 'undefined' else 'missing')",
    "    except Exception as e:",
    "        print(name, 'missing', type(e).__name__)",
    "try:",
    "    import js",
    "    js.eval('1+1')",
    "    print('eval available')",
    "except Exception as e:",
    "    print('eval blocked', type(e).__name__)",
    "import requests",
    "try:",
    "    requests.get('https://example.com')",
    "except requests.ConnectionError as e:",
    "    print('NET', e)",
  ].join("\n") + "\n");
  await runAndWait(page);
  const out = page.getByTestId("output");
  await expect(out).toContainText("BLOCKED");
  await expect(out).toContainText("BLOCKED pyodide.http");
  for (const n of ["fetch", "XMLHttpRequest", "WebSocket", "importScripts", "EventSource"]) await expect(out).toContainText(`${n} missing`);
  await expect(out).not.toContainText("eval available");
  await expect(out).toContainText("NET Practice sandbox: real internet access is disabled");
});

test("worker script is served with a CSP that only allows the runtime assets", async ({ request }) => {
  const res = await request.get("/runner-worker.js?v=314.0.7");
  const csp = res.headers()["content-security-policy"];
  expect(csp).toContain("default-src 'none'");
  expect(csp).toMatch(/connect-src \S+\/pyodide\/ \S+\/py\/$/);
  expect(csp).not.toContain("/api");
});

test("pages send a nonce-based CSP", async ({ request }) => {
  const res = await request.get("/");
  const csp = res.headers()["content-security-policy"];
  expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toContain("unsafe-eval");
});

test("API rejects CSRF, cross-origin and unauthenticated requests", async ({ page, playwright, baseURL }) => {
  await onboardFast(page);
  const noToken = await page.request.put("/api/settings", { data: { theme: "dark", fontSize: 15, extraKeys: true, reducedMotion: false, tutorEnabled: true, autosave: true } });
  expect(noToken.status()).toBe(403);
  expect((await noToken.json()).code).toBe("csrf");
  const evil = await page.request.post("/api/reset", { data: { confirm: "RESET" }, headers: { Origin: "https://evil.example" } });
  expect(evil.status()).toBe(403);
  const anon = await playwright.request.newContext({ baseURL });
  expect((await anon.get("/api/dashboard")).status()).toBe(401);
  expect((await anon.get("/api/hints?itemId=first-program-ex")).status()).toBe(401);
  await anon.dispose();
});

test("hints, solutions and answer keys are not shipped to the browser", async ({ page }) => {
  const lesson = getLesson("first-program")!;
  await onboardFast(page);
  const res = await page.request.get("/learn/first-program");
  const html = await res.text();
  expect(html).toContain(lesson.exercise.title);
  for (const hint of lesson.exercise.hints) expect(html).not.toContain(hint.slice(0, 40));
  expect(html).not.toContain(lesson.exercise.solution.explanation.slice(0, 40));
  for (const q of lesson.masteryCheck) expect(html).not.toContain(q.explanation.slice(0, 40));
});

test("server enforces hint order and solution gating", async ({ page }) => {
  await onboardFast(page);
  const csrf = await page.evaluate(async () => (await (await fetch("/api/me")).json()).csrfToken);
  const h = { "X-CSRF-Token": csrf };
  const skip = await page.request.post("/api/hints", { data: { itemId: "first-program-ex", level: 3 }, headers: h });
  expect(skip.status()).toBe(409);
  for (const level of [1, 2, 3]) expect((await page.request.post("/api/hints", { data: { itemId: "first-program-ex", level }, headers: h })).ok()).toBe(true);
  const sol = await page.request.post("/api/hints", { data: { itemId: "first-program-ex", level: 4 }, headers: h });
  expect(sol.status()).toBe(409);
  expect((await sol.json()).code).toBe("attempt_first");
  const bad = await page.request.post("/api/attempts", { data: { itemId: "first-program-ex", code: "", results: [{ id: "made-up", passed: true }] }, headers: h });
  expect(bad.status()).toBe(400);
});
