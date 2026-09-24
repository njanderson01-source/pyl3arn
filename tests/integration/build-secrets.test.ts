import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { lessons, projects } from "@content/index";

const STATIC = join(process.cwd(), ".next", "static");
const hasBuild = existsSync(STATIC);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe.skipIf(!hasBuild)("client bundle (.next/static) contains no secrets or answer keys", () => {
  const all = hasBuild ? files(STATIC).filter((f) => /\.(js|css|html|json|txt)$/.test(f)).map((f) => ({ f, s: readFileSync(f, "utf8") })) : [];

  it("has no credentials, env var values or connection strings", () => {
    const patterns = [/AI_GATEWAY_API_KEY/, /VERCEL_OIDC_TOKEN/, /DATABASE_URL/, /postgres(ql)?:\/\//, /sk-[A-Za-z0-9]{20,}/, /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, /e2e-stub-key/, /ai-gateway\.vercel\.sh/];
    for (const { f, s } of all) for (const p of patterns) expect(p.test(s), `${p} found in ${f}`).toBe(false);
  });

  it("does not bundle hints, solutions or mastery-check answers", () => {
    const secrets = [
      ...lessons.flatMap((l) => [...l.exercise.hints, l.exercise.solution.explanation, ...l.masteryCheck.map((q) => q.explanation)]),
      ...projects.flatMap((p) => p.milestones.flatMap((m) => [...m.hints, m.solution.explanation])),
    ].map((t) => t.slice(0, 50)).filter((t) => t.length >= 30);
    const blob = all.map((x) => x.s).join("\n");
    const leaked = secrets.filter((t) => blob.includes(t) || blob.includes(JSON.stringify(t).slice(1, -1)));
    expect(leaked).toEqual([]);
  });
});
