import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Scans everything a browser can receive: client bundles (.next/static) and prerendered HTML/RSC payloads
 * (.next/server/app/*.html|*.rsc|*.body). Secret VALUES from the environment are compared without ever
 * printing them (assertion messages name only the variable and the file).
 */
const STATIC = join(process.cwd(), ".next", "static");
const PRERENDER = join(process.cwd(), ".next", "server", "app");
const hasBuild = existsSync(STATIC);

function files(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe.skipIf(!hasBuild)("browser-facing build output contains no secrets", () => {
  const all = hasBuild
    ? [...files(STATIC).filter((f) => /\.(js|css|html|json|txt)$/.test(f)), ...files(PRERENDER).filter((f) => /\.(html|rsc|body|meta)$/.test(f))].map((f) => ({ f, s: readFileSync(f, "utf8") }))
    : [];

  it("scanned a real build", () => { expect(all.length).toBeGreaterThan(10); });

  it("has no credential names, provider endpoints or token-shaped strings", () => {
    const patterns = [/AI_GATEWAY_API_KEY/, /VERCEL_OIDC_TOKEN/, /KIMI_API_KEY/, /XAI_API_KEY/, /DATABASE_URL/, /postgres(ql)?:\/\//, /sk-[A-Za-z0-9]{20,}/, /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, /e2e-stub-key/, /ai-gateway\.vercel\.sh/, /api\.kimi\.com/, /api\.x\.ai/, /kimi-for-coding/];
    for (const { f, s } of all) for (const p of patterns) expect(p.test(s), `${p} found in ${f}`).toBe(false);
  });

  it("does not contain the actual values of secret env vars present in this environment", () => {
    for (const name of ["KIMI_API_KEY", "AI_GATEWAY_API_KEY", "VERCEL_OIDC_TOKEN", "XAI_API_KEY"]) {
      const v = process.env[name];
      if (!v || v.length < 8) continue;
      const leaked = all.filter(({ s }) => s.includes(v)).map(({ f }) => f);
      expect(leaked, `value of ${name} found in build output`).toEqual([]);
    }
  });
});
