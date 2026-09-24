import { describe, it, expect, beforeEach, afterAll, beforeAll } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { freshDb, Client } from "../helpers/api";
import * as signup from "@/app/api/auth/signup/route";
import * as tutorRoute from "@/app/api/tutor/route";
import * as hints from "@/app/api/hints/route";
import * as attempts from "@/app/api/attempts/route";
import { looksLikeSolution, systemPrompt } from "@/lib/server/tutor/tutor";
import { GatewayProvider, estimateCost } from "@/lib/server/tutor/gateway";
import { getLesson } from "@content/index";

type Behaviour = (model: string) => { status: number; body: unknown };
let behaviour: Behaviour = () => ({ status: 200, body: {} });
const seen: { model: string; auth?: string; body: { messages: { role: string; content: string }[]; max_tokens: number } }[] = [];
let server: Server;
let base = "";

beforeAll(async () => {
  server = createServer((req, res) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => {
      const body = JSON.parse(b || "{}");
      seen.push({ model: body.model, auth: req.headers.authorization, body });
      const r = behaviour(body.model);
      res.writeHead(r.status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(r.body));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
});
afterAll(() => server.close());

const ok = (text: string, cost?: number) => ({ status: 200, body: { choices: [{ message: { content: text } }], usage: { prompt_tokens: 1000, completion_tokens: 100, ...(cost ? { cost } : {}) } } });
const lesson = getLesson("first-program")!;

function configure(env: Record<string, string | undefined>) {
  for (const k of ["AI_GATEWAY_API_KEY", "AI_GATEWAY_BASE_URL", "VERCEL", "VERCEL_OIDC_TOKEN", "TUTOR_PROVIDER", "TUTOR_DAILY_LIMIT", "TUTOR_MONTHLY_BUDGET_USD", "TUTOR_MODELS", "TUTOR_MAX_OUTPUT_TOKENS"]) delete process.env[k];
  Object.assign(process.env, env);
}

async function user() {
  const c = new Client();
  await c.call(signup.POST, "POST", "/api/auth/signup", { username: `u${Math.random().toString(36).slice(2, 10)}`, password: "long enough pw" });
  return c;
}
const ask = (c: Client, body: Record<string, unknown>) => c.call(tutorRoute.POST, "POST", "/api/tutor", { contextKey: `ex:${lesson.exercise.id}`, itemId: lesson.exercise.id, ...body });

beforeEach(async () => {
  await freshDb();
  seen.length = 0;
  behaviour = () => ok("What do you think print returns?");
  configure({ AI_GATEWAY_API_KEY: "test-key", AI_GATEWAY_BASE_URL: base });
});

describe("tutor availability", () => {
  it("is honestly unavailable when no gateway credentials exist (no paid fallback)", async () => {
    configure({});
    const c = await user();
    const s = await c.call(tutorRoute.GET, "GET", `/api/tutor?contextKey=ex:${lesson.exercise.id}`);
    expect(s.data.status).toMatchObject({ state: "unavailable", reason: "not_configured" });
    const r = await ask(c, { mode: "hint" });
    expect(r.data.ok).toBe(false);
    expect(seen).toHaveLength(0);
  });
  it("can be disabled by the operator", async () => {
    configure({ AI_GATEWAY_API_KEY: "k", TUTOR_PROVIDER: "none" });
    const c = await user();
    expect((await c.call(tutorRoute.GET, "GET", "/api/tutor?contextKey=lab:scratch")).data.status.state).toBe("unavailable");
  });
});

describe("tutor requests", () => {
  it("builds context on the server, uses a bounded max_tokens and persists the conversation", async () => {
    const c = await user();
    const r = await ask(c, { mode: "hint", code: "print('hi')", error: "NameError: x" });
    expect(r.data.ok).toBe(true);
    expect(r.data.reply).toContain("print returns");
    expect(seen[0].auth).toBe("Bearer test-key");
    expect(seen[0].model).toBe("spacexai/grok-4.1-fast-non-reasoning");
    expect(seen[0].body.max_tokens).toBe(600);
    const sys = seen[0].body.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
    expect(sys).toContain(lesson.exercise.title);
    expect(sys).toContain("has NOT unlocked the solution");
    expect(sys).not.toContain(lesson.exercise.solution.code.trim());
    expect(sys).toMatch(/beginner/);
    const hist = await c.call(tutorRoute.GET, "GET", `/api/tutor?contextKey=ex:${lesson.exercise.id}`);
    expect(hist.data.messages.map((m: { role: string }) => m.role)).toEqual(["user", "assistant"]);
  });
  it("includes the solution only after the learner unlocked it", async () => {
    const c = await user();
    for (const level of [1, 2, 3]) await c.call(hints.POST, "POST", "/api/hints", { itemId: lesson.exercise.id, level });
    await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.exercise.id, code: "", results: lesson.exercise.tests.map((t) => ({ id: t.id, passed: false })) });
    await c.call(hints.POST, "POST", "/api/hints", { itemId: lesson.exercise.id, level: 4 });
    await ask(c, { mode: "review" });
    const sys = seen[0].body.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
    expect(sys).toContain("HAS unlocked the reference solution");
    expect(sys).toContain(lesson.exercise.solution.code.trim().split("\n")[1]);
  });
  it("replaces replies that dump the unrevealed solution", async () => {
    behaviour = () => ok("Here you go:\n```python\n" + lesson.exercise.solution.code + "```");
    const c = await user();
    const r = await ask(c, { mode: "free", message: "just give me the answer" });
    expect(r.data.reply).not.toContain("My goal: use Python for AI.");
    expect(r.data.reply).toMatch(/step by step/);
  });
  it("falls back to the next free-tier model on 429/403, and reports quota exhaustion (402) without retrying paid options", async () => {
    behaviour = (m) => (m.startsWith("spacexai") ? { status: 429, body: {} } : ok("fallback answer"));
    const c = await user();
    expect((await ask(c, { mode: "hint" })).data.reply).toBe("fallback answer");
    expect(seen.map((s) => s.model)).toEqual(["spacexai/grok-4.1-fast-non-reasoning", "google/gemini-2.5-flash-lite"]);
    seen.length = 0;
    behaviour = () => ({ status: 402, body: { error: { message: "insufficient credits" } } });
    const r = await ask(c, { mode: "hint" });
    expect(r.data).toMatchObject({ ok: false, status: { state: "unavailable", reason: "quota" } });
    expect(seen).toHaveLength(1);
  });
  it("enforces the per-user daily limit with a friendly state", async () => {
    configure({ AI_GATEWAY_API_KEY: "k", AI_GATEWAY_BASE_URL: base, TUTOR_DAILY_LIMIT: "2" });
    const c = await user();
    expect((await ask(c, { mode: "hint" })).data.status).toMatchObject({ state: "ready", remainingToday: 1 });
    expect((await ask(c, { mode: "hint" })).data.status.state).toBe("limit");
    const r = await ask(c, { mode: "hint" });
    expect(r.data).toMatchObject({ ok: false, status: { state: "limit" } });
    expect(r.data.status.message).toMatch(/today's tutor limit/);
    expect(seen).toHaveLength(2);
    // Other learners are unaffected.
    expect((await ask(await user(), { mode: "hint" })).data.ok).toBe(true);
  });
  it("global monthly budget guard stops calls before they could exceed the free credit", async () => {
    configure({ AI_GATEWAY_API_KEY: "k", AI_GATEWAY_BASE_URL: base, TUTOR_MONTHLY_BUDGET_USD: "0.01" });
    behaviour = () => ok("answer", 0.006);
    const c = await user();
    expect((await ask(c, { mode: "hint" })).data.ok).toBe(true);
    expect((await ask(c, { mode: "hint" })).data.ok).toBe(true); // 0.012 spent now
    const r = await ask(await user(), { mode: "hint" });
    expect(r.data).toMatchObject({ ok: false, status: { state: "unavailable", reason: "monthly_budget" } });
    expect(seen).toHaveLength(2);
  });
  it("requires a question in free-form mode", async () => {
    const c = await user();
    expect((await ask(c, { mode: "free", message: "  " })).status).toBe(400);
  });
});

describe("tutor helpers", () => {
  it("system prompt adapts to mastery and forbids solution dumping", () => {
    expect(systemPrompt({ avgLevel: 1, solution: null, hasItem: true })).toMatch(/beginner/);
    expect(systemPrompt({ avgLevel: 4.5, solution: null, hasItem: true })).toMatch(/proficient/);
    expect(systemPrompt({ avgLevel: 1, solution: null, hasItem: true })).toMatch(/NEVER write the complete solution/);
    expect(systemPrompt({ avgLevel: 1, solution: "x", hasItem: true })).toMatch(/may show and explain it/);
  });
  it("looksLikeSolution detects copied solutions but not small illustrative snippets", () => {
    const sol = "def total(xs):\n    result = 0\n    for x in xs:\n        result += x\n    return result\n";
    expect(looksLikeSolution("```python\n" + sol + "```", sol)).toBe(true);
    expect(looksLikeSolution("Try a loop:\n```python\nfor item in items:\n    print(item)\n```", sol)).toBe(false);
  });
  it("cost estimate uses listed prices and is pessimistic for unknown models", () => {
    expect(estimateCost("google/gemini-2.5-flash-lite", 1_000_000, 0)).toBeCloseTo(0.1);
    expect(estimateCost("unknown/model", 0, 1_000_000)).toBe(15);
    expect(new GatewayProvider().maxCostUsd(3000, 600)).toBeLessThan(0.001);
  });
});
