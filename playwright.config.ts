import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = Number(process.env.E2E_PORT ?? 3200);
const STUB_PORT = PORT + 99;
const dbDir = mkdtempSync(join(tmpdir(), "pytutor-e2e-"));

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", channel: process.env.PW_CHANNEL ?? "chrome" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL ?? "chrome" } },
    { name: "pixel7", use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL ?? "chrome" } },
  ],
  webServer: [
    { command: `node tests/e2e/tutor-stub.mjs ${STUB_PORT}`, port: STUB_PORT, reuseExistingServer: false },
    {
      command: `npx next start -p ${PORT}`,
      port: PORT,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        SQLITE_PATH: join(dbDir, "e2e.db"),
        AI_GATEWAY_BASE_URL: `http://127.0.0.1:${STUB_PORT}/v1`,
        AI_GATEWAY_API_KEY: "e2e-stub-key-not-a-real-secret",
        TUTOR_DAILY_LIMIT: "3",
        RATE_LIMIT_SCALE: "50",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
