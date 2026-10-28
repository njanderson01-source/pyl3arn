import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3200);
const STUB_PORT = PORT + 99;
const channel = process.env.PW_CHANNEL ?? "chrome";
const ANDROID_UA = "Mozilla/5.0 (Linux; Android 15; SM-S731B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

/** BASE_URL=https://… runs the suite against a deployed site (no local servers). */
const remote = process.env.BASE_URL;
// Local runs use a random tutor access code + token secret per run (never a real one).
process.env.E2E_TUTOR_ACCESS_CODE ??= randomBytes(12).toString("base64url");
process.env.E2E_TUTOR_TOKEN_SECRET ??= randomBytes(32).toString("base64url");

export default defineConfig({
  testDir: "tests/e2e",
  // Against a deployed site only the live acceptance test and screenshots make sense (the rest needs the local stub).
  testMatch: remote ? /(live|screenshots|edge|ai-terms|offline)\.spec\.ts$/ : /.*\.spec\.ts$/,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: remote ?? `http://localhost:${PORT}`, trace: "retain-on-failure", channel, serviceWorkers: "block" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel } },
    { name: "pixel7", use: { ...devices["Pixel 7"], channel } },
    // NJ's phone: Samsung Galaxy S25 FE (Android Chrome), ~412×915 CSS px.
    { name: "s25fe", use: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: ANDROID_UA, channel } },
    // NJ's laptop: Lenovo Yoga C930 (1280×720 CSS px, touch screen, 2-in-1).
    { name: "yoga", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 720 }, hasTouch: true, channel } },
  ],
  webServer: remote ? undefined : [
    { command: `node tests/e2e/tutor-stub.mjs ${STUB_PORT}`, port: STUB_PORT, reuseExistingServer: false },
    {
      command: `npx next start -p ${PORT}`,
      port: PORT,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        AI_GATEWAY_BASE_URL: `http://127.0.0.1:${STUB_PORT}/v1`,
        AI_GATEWAY_API_KEY: "e2e-stub-key-not-a-real-secret",
        KIMI_BASE_URL: `http://127.0.0.1:${STUB_PORT}/kimi/v1`,
        KIMI_API_KEY: "e2e-kimi-stub-not-a-real-secret",
        TUTOR_PROVIDERS: "gateway,kimi",
        MOONSHOT_BASE_URL: `http://127.0.0.1:${STUB_PORT}/moon/v1`,
        TUTOR_ACCESS_CODE: process.env.E2E_TUTOR_ACCESS_CODE,
        TUTOR_TOKEN_SECRET: process.env.E2E_TUTOR_TOKEN_SECRET,
        TUTOR_DAILY_LIMIT: "3",
        TUTOR_KIMI_DAILY_LIMIT: "1000",
        RATE_LIMIT_SCALE: "50",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
