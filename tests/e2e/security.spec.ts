import { test, expect } from "@playwright/test";
import { onboardFast, setCode, runAndWait } from "./helpers";

test("no cookies, no accounts: the app sets no cookies at all", async ({ page, context }) => {
  await onboardFast(page);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe("");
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

test("removed server features are really gone (no dead routes)", async ({ request }) => {
  for (const path of ["/api/auth/login", "/api/attempts", "/api/hints", "/api/settings", "/api/dashboard", "/login", "/signup"]) {
    const r = await request.get(path);
    expect(r.status(), path).toBe(404);
  }
});

test("security headers are present", async ({ request }) => {
  const h = (await request.get("/")).headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-powered-by"]).toBeUndefined();
});
