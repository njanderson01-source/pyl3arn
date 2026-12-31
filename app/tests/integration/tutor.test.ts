import { describe, it, expect, beforeEach, afterAll, beforeAll } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { NextRequest } from "next/server";
import * as tutorRoute from "@/app/api/tutor/route";
import * as health from "@/app/api/health/route";
import { looksLikeSolution, systemPrompt } from "@/lib/server/tutor/tutor";
import { __resetLimits } from "@/lib/server/limits";
import { __resetCreditCache } from "@/lib/server/tutor/gateway";
import { __resetMoonshot, worstCaseCostCny } from "@/lib/server/tutor/moonshot";
import { getLesson } from "@content/index";
import * as accessRoute from "@/app/api/tutor/access/route";
import { __resetAccess, redeemCode } from "@/lib/server/tutor/access";

type Reply = { status: number; body: unknown };
let gateway: (model: string) => Reply;
let kimi: (model: string) => Reply;
let credits: Reply;
let moon: (model: string) => Reply;
let moonBalance: Reply;
let xai: (model: string) => Reply;
const seen: { which: "gateway" | "kimi" | "credits" | "moonshot" | "balance" | "xai"; temperature?: number; thinking?: unknown; model?: string; auth?: string; ua?: string; body?: { messages: { role: string; content: string }[]; max_tokens: number } }[] = [];
let server: Server;
let base = "";

beforeAll(async () => {
  server = createServer((req, res) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => {
      const send = (r: Reply) => { res.writeHead(r.status, { "Content-Type": "application/json" }); res.end(JSON.stringify(r.body)); };
      if (req.url === "/gw/v1/credits") { seen.push({ which: "credits", auth: req.headers.authorization }); return send(credits); }
      if (req.url === "/moon/v1/users/me/balance") { seen.push({ which: "balance", auth: req.headers.authorization }); return send(moonBalance); }
      const body = JSON.parse(b || "{}");
      const which = req.url?.startsWith("/xai/") ? "xai" : req.url?.startsWith("/kimi/") ? "kimi" : req.url?.startsWith("/moon/") ? "moonshot" : "gateway";
      seen.push({ which, model: body.model, auth: req.headers.authorization, ua: req.headers["user-agent"], body, temperature: body.temperature, thinking: body.thinking });
      send(which === "xai" ? xai(body.model) : which === "kimi" ? kimi(body.model) : which === "moonshot" ? moon(body.model) : gateway(body.model));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

const ok = (text: string): Reply => ({ status: 200, body: { choices: [{ message: { content: text } }], usage: { prompt_tokens: 100, completion_tokens: 10 } } });
const lesson = getLesson("first-program")!;
const ENV_KEYS = ["AI_GATEWAY_API_KEY", "AI_GATEWAY_BASE_URL", "VERCEL", "VERCEL_OIDC_TOKEN", "TUTOR_PROVIDERS", "TUTOR_PROVIDER", "TUTOR_DAILY_LIMIT", "TUTOR_GLOBAL_DAILY_LIMIT", "TUTOR_KIMI_DAILY_LIMIT", "TUTOR_IP_PER_MINUTE", "TUTOR_GATEWAY_MIN_BALANCE_USD", "TUTOR_MODELS", "KIMI_API_KEY", "KIMI_BASE_URL", "KIMI_MODEL", "RATE_LIMIT_SCALE", "TUTOR_ACCESS_CODE", "TUTOR_TOKEN_SECRET", "MOONSHOT_BASE_URL", "MOONSHOT_MODEL", "TUTOR_MOONSHOT_MIN_VOUCHER_CNY", "TUTOR_MOONSHOT_RPM", "XAI_API_KEY", "XAI_MODEL", "XAI_BASE_URL", "TUTOR_MAX_OUTPUT_TOKENS"];
const CODE = "correct-horse-battery";
const ACCESS = { TUTOR_ACCESS_CODE: CODE, TUTOR_TOKEN_SECRET: "s".repeat(24) + "0123456789abcdef-test" };
/** Sets env for a test. The access code is configured unless a test overrides it (use "" to unset). */
function configure(env: Record<string, string>) {
  for (const k of ENV_KEYS) delete process.env[k];
  Object.assign(process.env, ACCESS, { MOONSHOT_BASE_URL: `${base}/moon/v1` }, env);
  for (const k of ENV_KEYS) if (process.env[k] === "") delete process.env[k];
}
/** A valid device token for the current env (redeemed from an IP nobody else uses). */
function token() {
  const r = redeemCode("token-helper", CODE);
  return r.ok ? r.token : "";
}
const both = () => ({ TUTOR_PROVIDERS: "gateway,kimi", AI_GATEWAY_API_KEY: "gw-test", AI_GATEWAY_BASE_URL: `${base}/gw/v1`, KIMI_API_KEY: "kimi-test", KIMI_BASE_URL: `${base}/kimi/v1` });

function req(method: "GET" | "POST", body?: unknown, headers: Record<string, string> = {}, ip = "1.2.3.4") {
  return new NextRequest("http://localhost:3000/api/tutor", {
    method,
    headers: { host: "localhost:3000", "x-real-ip": ip, authorization: `Bearer ${token()}`, ...(body !== undefined ? { "content-type": "application/json", origin: "http://localhost:3000", "sec-fetch-site": "same-origin" } : {}), ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}
const ask = async (body: Record<string, unknown> = {}, ip?: string, headers?: Record<string, string>) => {
  const res = await tutorRoute.POST(req("POST", { contextKey: `ex:${lesson.exercise.id}`, itemId: lesson.exercise.id, lessonId: lesson.id, mode: "hint", ...body }, headers, ip));
  return { status: res.status, data: (await res.json()) as { ok?: boolean; reply?: string; servedBy?: string; status?: { state: string; reason?: string; remainingToday?: number }; code?: string } };
};

beforeEach(() => {
  seen.length = 0;
  __resetLimits(); __resetCreditCache(); __resetAccess(); __resetMoonshot();
  moon = () => ok("Moonshot says: what do you predict?");
  moonBalance = { status: 200, body: { code: 0, data: { available_balance: 13.6, voucher_balance: 13.6, cash_balance: 0 }, status: true } };
  gateway = () => ok("What do you think print returns?");
  kimi = () => ok("Kimi says: try predicting first.");
  xai = () => ok("Grok says: what do you predict?");
  credits = { status: 200, body: { balance: "4.50", total_used: "0.50" } };
  configure(both());
});

describe("availability", () => {
  it("is honestly unavailable with no providers configured", async () => {
    configure({});
    const r = await tutorRoute.GET(req("GET"));
    expect((await r.json()).status).toMatchObject({ state: "unavailable", reason: "not_configured" });
    const a = await ask();
    expect(a.data.ok).toBe(false);
    expect(seen).toHaveLength(0);
  });
  it("health exposes booleans only", async () => {
    const r = await (await health.GET()).json();
    expect(r).toEqual({ ok: true, tutor: true, accessCodeConfigured: true, xaiConfigured: false, moonshotConfigured: false, kimiConfigured: true, gatewayConfigured: true });
    expect(JSON.stringify(r)).not.toContain(CODE);
    expect(JSON.stringify(r)).not.toMatch(/test|http|kimi-for/);
  });
});

describe("provider order", () => {
  it("defaults to Grok when XAI_API_KEY is set, with Moonshot as the Kimi fallback", async () => {
    configure({ XAI_API_KEY: "xai-secret-test-key-do-not-leak", XAI_BASE_URL: `${base}/xai/v1`, KIMI_API_KEY: "moon-test" });
    const a = await ask();
    expect(a.data).toMatchObject({ ok: true, servedBy: "xai", model: "grok-4.3" });
    expect(JSON.stringify(a.data)).not.toContain("xai-secret-test-key-do-not-leak");
    expect(seen.some((s) => s.which === "moonshot" || s.which === "gateway" || s.which === "kimi")).toBe(false);
    const status = await (await tutorRoute.GET(req("GET"))).json();
    expect(status.status.poweredBy).toBe("grok");
    xai = () => ({ status: 500, body: { error: "xai-secret-test-key-do-not-leak" } });
    const fallback = await ask({}, "8.8.8.8");
    expect(fallback.data.servedBy).toBe("moonshot");
    expect(JSON.stringify(fallback.data)).not.toContain("xai-secret-test-key-do-not-leak");
  });
  it("stays unconfigured when neither the xAI key nor the Kimi key is set", async () => {
    configure({});
    const a = await ask();
    expect(a.data.ok).toBe(false);
    expect(a.data.status).toMatchObject({ state: "unavailable", reason: "not_configured" });
    expect(seen).toHaveLength(0);
  });
  it("uses the gateway first and sends context statelessly", async () => {
    const a = await ask({ code: "print('hi')", history: [{ role: "user", content: "earlier q" }, { role: "assistant", content: "earlier a" }], learner: { hintsUnlocked: 1, attempts: [{ passed: false, testsPassed: 1, testsTotal: 3, errorType: "NameError", failing: ["t2"] }] } });
    expect(a.data).toMatchObject({ ok: true, servedBy: "gateway" });
    const g = seen.find((s) => s.which === "gateway")!;
    expect(g.auth).toBe("Bearer gw-test");
    const all = g.body!.messages.map((m) => m.content).join("\n");
    expect(all).toContain(lesson.exercise.instructions.slice(0, 40));
    expect(all).toContain("earlier q");
    expect(all).toContain(lesson.exercise.hints[0]);
    expect(all).not.toContain(lesson.exercise.hints[1]);
    expect(all).toContain("has NOT unlocked the solution");
    expect(all).not.toContain(lesson.exercise.solution.code);
    expect(all).toMatch(/Encourage prediction/);
    expect(seen.some((s) => s.which === "kimi")).toBe(false);
  });
  it("includes the solution only when the learner unlocked it", async () => {
    await ask({ learner: { hintsUnlocked: 3, solutionUnlocked: true } });
    const all = seen.find((s) => s.which === "gateway")!.body!.messages.map((m) => m.content).join("\n");
    expect(all).toContain(lesson.exercise.solution.code.trim().split("\n")[0]);
  });
  it("falls back to Kimi when the gateway errors, with an honest User-Agent", async () => {
    gateway = () => ({ status: 500, body: {} });
    const a = await ask();
    expect(a.data).toMatchObject({ ok: true, servedBy: "kimi" });
    const k = seen.find((s) => s.which === "kimi")!;
    expect(k.model).toBe("kimi-for-coding");
    expect(k.auth).toBe("Bearer kimi-test");
    expect(k.ua).toMatch(/^python-ai-tutor\//);
  });
  it("falls back to Kimi when the gateway credit is used up (402)", async () => {
    gateway = () => ({ status: 402, body: {} });
    expect((await ask()).data.servedBy).toBe("kimi");
  });
  it("skips the gateway without calling it when the credit balance is below the reserve", async () => {
    credits = { status: 200, body: { balance: "0.80", total_used: "4.20" } };
    const a = await ask();
    expect(a.data.servedBy).toBe("kimi");
    expect(seen.some((s) => s.which === "gateway")).toBe(false);
  });
  it("fails closed: skips the gateway when its credit balance can't be read (audit fix)", async () => {
    credits = { status: 500, body: {} };
    const a = await ask();
    expect(a.data.servedBy).toBe("kimi");
    expect(seen.some((s) => s.which === "gateway")).toBe(false);
  });
  it("uses the Kimi Code provider when explicitly selected", async () => {
    configure({ TUTOR_PROVIDERS: "kimi", KIMI_API_KEY: "kimi-test", KIMI_BASE_URL: `${base}/kimi/v1` });
    expect((await ask()).data.servedBy).toBe("kimi");
  });
  it("enforces the separate Kimi daily cap", async () => {
    configure({ ...both(), TUTOR_KIMI_DAILY_LIMIT: "2" });
    gateway = () => ({ status: 500, body: {} });
    expect((await ask({}, "10.0.0.1")).data.servedBy).toBe("kimi");
    expect((await ask({}, "10.0.0.2")).data.servedBy).toBe("kimi");
    const third = await ask({}, "10.0.0.3");
    expect(third.data.ok).toBe(false);
    expect(third.data.status).toMatchObject({ state: "unavailable", reason: "cap" });
    expect(seen.filter((s) => s.which === "kimi")).toHaveLength(2);
  });
  it("reports unavailable when every provider fails, without charging the daily allowance", async () => {
    gateway = () => ({ status: 500, body: {} });
    kimi = () => ({ status: 403, body: { error: { type: "access_terminated_error" } } });
    const a = await ask();
    expect(a.data.ok).toBe(false);
    expect(a.data.status?.state).toBe("unavailable");
    const s = await (await tutorRoute.GET(req("GET"))).json();
    expect(s.status.remainingToday).toBe(40);
  });
});

describe("abuse controls", () => {
  it("rate-limits per IP per minute", async () => {
    configure({ ...both(), TUTOR_IP_PER_MINUTE: "2" });
    expect((await ask()).data.ok).toBe(true);
    expect((await ask()).data.ok).toBe(true);
    const third = await ask();
    expect(third.status).toBe(429);
    expect(third.data.status?.reason).toBe("rate_limited");
    expect((await ask({}, "9.9.9.9")).data.ok).toBe(true);
  });
  it("enforces the per-IP daily limit", async () => {
    configure({ ...both(), TUTOR_DAILY_LIMIT: "2" });
    await ask(); await ask();
    const r = await ask();
    expect(r.data.status).toMatchObject({ state: "limit" });
  });
  it("enforces the global daily cap", async () => {
    configure({ ...both(), TUTOR_GLOBAL_DAILY_LIMIT: "2" });
    await ask({}, "1.1.1.1"); await ask({}, "2.2.2.2");
    const r = await ask({}, "3.3.3.3");
    expect(r.data.status).toMatchObject({ state: "unavailable", reason: "global_daily" });
  });
  it("rejects cross-site, non-JSON, oversized and malformed requests", async () => {
    expect((await ask({}, undefined, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await ask({}, undefined, { origin: "https://evil.example" })).status).toBe(403);
    expect((await ask({}, undefined, { "content-type": "text/plain" })).status).toBe(415);
    expect((await ask({ code: "x".repeat(70_000) })).status).toBe(413);
    expect((await ask({ history: Array.from({ length: 9 }, () => ({ role: "user", content: "a" })) })).status).toBe(400);
    expect((await ask({ contextKey: "../../etc" })).status).toBe(400);
    expect((await ask({ mode: "free", message: "  " })).status).toBe(400);
    expect(seen.filter((s) => s.which !== "credits")).toHaveLength(0);
  });
});

describe("body size cap (audit fix)", () => {
  const streamed = (chunks: string[]) => new NextRequest("http://localhost:3000/api/tutor", {
    method: "POST",
    headers: { host: "localhost:3000", "x-real-ip": "9.9.9.9", authorization: `Bearer ${token()}`, "content-type": "application/json", origin: "http://localhost:3000", "sec-fetch-site": "same-origin" },
    body: new ReadableStream({ start(c) { for (const ch of chunks) c.enqueue(new TextEncoder().encode(ch)); c.close(); } }),
    duplex: "half", // Node's fetch needs duplex for streamed bodies
  } as ConstructorParameters<typeof NextRequest>[1]);
  it("rejects a chunked body with no Content-Length once it passes 64 KB, without calling a provider", async () => {
    configure(both());
    const res = await tutorRoute.POST(streamed(['{"mode":"hint","code":"', ...Array.from({ length: 20 }, () => "x".repeat(8192)), '"}']));
    expect(res.status).toBe(413);
    expect(seen.filter((s) => s.which !== "credits")).toHaveLength(0);
  });
  it("counts bytes, not characters (multi-byte text can't slip past the cap)", async () => {
    configure(both());
    const res = await ask({ code: "€".repeat(30_000) }); // 30k chars but 90 KB of UTF-8
    expect(res.status).toBe(413);
  });
  it("rejects invalid UTF-8 as bad JSON", async () => {
    configure(both());
    const r = new NextRequest("http://localhost:3000/api/tutor", {
      method: "POST",
      headers: { host: "localhost:3000", "x-real-ip": "9.9.9.8", authorization: `Bearer ${token()}`, "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]),
    });
    expect((await tutorRoute.POST(r)).status).toBe(400);
  });
});

describe("answer protection", () => {
  it("replaces replies that reproduce the locked solution", async () => {
    const sol = lesson.exercise.solution.code;
    gateway = () => ok("Here you go:\n```python\n" + sol + "\n```");
    const a = await ask();
    if (looksLikeSolution("```python\n" + sol + "\n```", sol)) expect(a.data.reply).toMatch(/step by step/);
  });
  it("looksLikeSolution detects copies but not small snippets", () => {
    const sol = "total = 0\nfor n in numbers:\n    total += n\nprint(total)";
    expect(looksLikeSolution("```python\n" + sol + "\n```", sol)).toBe(true);
    expect(looksLikeSolution("```python\nprint(total)\n```", sol)).toBe(false);
  });
  it("prompt adapts to level and solution state", () => {
    expect(systemPrompt({ avgLevel: 1, solution: null })).toMatch(/NEVER write the complete solution/);
    expect(systemPrompt({ avgLevel: 1, solution: "x" })).toMatch(/may show and explain/);
    expect(systemPrompt({ avgLevel: 4.5, solution: null })).toMatch(/proficient/);
  });
});

describe("live status", () => {
  it("reports unavailable up front when no provider can serve (gateway below reserve, no Kimi)", async () => {
    configure({ TUTOR_PROVIDERS: "gateway", AI_GATEWAY_API_KEY: "gw-test", AI_GATEWAY_BASE_URL: `${base}/gw/v1` });
    credits = { status: 200, body: { balance: "0", total_used: "0" } };
    const s = await (await tutorRoute.GET(req("GET"))).json();
    expect(s.status).toMatchObject({ state: "unavailable", reason: "budget" });
    expect(seen.some((x) => x.which === "gateway")).toBe(false);
  });
  it("reports ready when the fallback can serve", async () => {
    credits = { status: 200, body: { balance: "0", total_used: "0" } };
    const s = await (await tutorRoute.GET(req("GET"))).json();
    expect(s.status.state).toBe("ready");
  });
});

function redeem(code: unknown, ip = "5.6.7.8", headers: Record<string, string> = {}) {
  return accessRoute.POST(new NextRequest("http://localhost:3000/api/tutor/access", {
    method: "POST",
    headers: { host: "localhost:3000", "x-real-ip": ip, "content-type": "application/json", origin: "http://localhost:3000", "sec-fetch-site": "same-origin", ...headers },
    body: JSON.stringify({ code }),
  }));
}

describe("private access code", () => {
  it("is DISABLED (never open) when TUTOR_ACCESS_CODE is unset, even with providers and a secret", async () => {
    configure({ ...both(), TUTOR_ACCESS_CODE: "" });
    const s = await (await tutorRoute.GET(req("GET", undefined, { authorization: "" }))).json();
    expect(s.status).toMatchObject({ state: "unavailable", reason: "disabled" });
    const a = await ask({}, undefined, { authorization: "" });
    expect(a.data.ok).toBe(false);
    expect(a.data.status).toMatchObject({ reason: "disabled" });
    expect((await redeem(CODE)).status).toBe(503);
    expect(seen.filter((x) => x.which !== "credits")).toHaveLength(0);
    expect((await (await health.GET()).json())).toMatchObject({ tutor: false, accessCodeConfigured: false });
  });
  it("is disabled when the token secret is missing", async () => {
    configure({ ...both(), TUTOR_TOKEN_SECRET: "" });
    expect((await ask({}, undefined, { authorization: "" })).data.status).toMatchObject({ reason: "disabled" });
  });
  it("rejects requests without a valid token (locked) and never calls a provider", async () => {
    for (const auth of ["", "Bearer ", "Bearer nonsense", `Bearer v1.${Math.floor(Date.now() / 1000)}.${"A".repeat(43)}`, `Bearer ${CODE}`]) {
      const a = await ask({}, undefined, { authorization: auth });
      expect(a.status).toBe(401);
      expect(a.data.status?.state).toBe("locked");
      const s = await (await tutorRoute.GET(req("GET", undefined, { authorization: auth }))).json();
      expect(s.status.state).toBe("locked");
    }
    expect(seen.filter((x) => x.which !== "credits")).toHaveLength(0);
  });
  it("wrong code is rejected with a generic message; the correct code returns a working token", async () => {
    const bad = await redeem("correct-horse-batterx");
    expect(bad.status).toBe(401);
    const badBody = await bad.json();
    expect(badBody).toEqual({ ok: false, code: "invalid", error: "That access code isn't valid." });
    const far = await (await redeem("zzz")).json();
    expect(far).toEqual(badBody); // same answer no matter how close
    const good = await redeem(`  ${CODE} `);
    expect(good.status).toBe(200);
    const { token: t } = await good.json();
    expect(t).toMatch(/^v1\.\d+\.[A-Za-z0-9_-]{43}$/);
    expect(t).not.toContain(CODE);
    const a = await ask({}, undefined, { authorization: `Bearer ${t}` });
    expect(a.data).toMatchObject({ ok: true });
  });
  it("locks an IP out after 5 wrong codes in 15 minutes (even the right code), other IPs unaffected", async () => {
    for (let i = 0; i < 4; i++) expect((await redeem(`wrong${i}`)).status).toBe(401);
    const fifth = await redeem("wrong5");
    expect(fifth.status).toBe(429);
    expect(Number(fifth.headers.get("retry-after"))).toBeGreaterThan(800);
    const right = await redeem(CODE);
    expect(right.status).toBe(429);
    expect(await right.json()).not.toHaveProperty("token");
    expect((await redeem(CODE, "8.8.4.4")).status).toBe(200);
  });
  it("lockout expires after the window", () => {
    const t0 = Date.now();
    for (let i = 0; i < 5; i++) redeemCode("7.7.7.7", "nope", t0);
    expect(redeemCode("7.7.7.7", CODE, t0 + 60_000)).toMatchObject({ ok: false, reason: "locked" });
    expect(redeemCode("7.7.7.7", CODE, t0 + 15 * 60_000 + 1000)).toMatchObject({ ok: true });
  });
  it("pauses redeeming for everyone after 50 wrong codes in an hour; issued tokens keep working", async () => {
    const t = token();
    const t0 = Date.now();
    for (let i = 0; i < 50; i++) redeemCode(`20.0.${Math.floor(i / 4)}.${i}`, "nope", t0);
    expect(redeemCode("30.0.0.1", CODE, t0)).toMatchObject({ ok: false, reason: "locked" });
    expect((await ask({}, undefined, { authorization: `Bearer ${t}` })).data.ok).toBe(true);
  });
  it("tokens stop working after the token secret is rotated, and after the code is changed", async () => {
    const t = token();
    expect((await ask({}, undefined, { authorization: `Bearer ${t}` })).data.ok).toBe(true);
    configure({ ...both(), TUTOR_TOKEN_SECRET: "rotated-secret-".padEnd(40, "x") });
    expect((await ask({}, undefined, { authorization: `Bearer ${t}` })).status).toBe(401);
    configure({ ...both(), TUTOR_ACCESS_CODE: "a-new-code" });
    expect((await ask({}, undefined, { authorization: `Bearer ${t}` })).status).toBe(401);
  });
  it("access endpoint rejects cross-site and non-JSON requests", async () => {
    expect((await redeem(CODE, undefined, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await redeem(CODE, undefined, { "content-type": "text/plain" })).status).toBe(415);
  });
});

describe("Moonshot hard $0 guard (voucher only, fail closed)", () => {
  const moonOnly = (extra: Record<string, string> = {}) => configure({ TUTOR_PROVIDERS: "moonshot", KIMI_API_KEY: "moon-test", ...extra });
  const bal = (voucher: number, cash = 0) => ({ status: 200, body: { code: 0, data: { available_balance: voucher + cash, voucher_balance: voucher, cash_balance: cash }, status: true } });
  const calls = () => seen.filter((s) => s.which === "moonshot").length;

  it("normal: voucher covers reserve + worst case -> answers with kimi-k2.6, non-thinking, 800 tokens", async () => {
    moonOnly();
    const a = await ask();
    expect(a.data).toMatchObject({ ok: true, servedBy: "moonshot", model: "kimi-k2.6" });
    const m = seen.find((s) => s.which === "moonshot")!;
    expect(m.auth).toBe("Bearer moon-test");
    expect(m.thinking).toEqual({ type: "disabled" });
    expect(m.temperature).toBe(0.6);
    expect(m.body!.max_tokens).toBe(800);
    expect(seen.findIndex((s) => s.which === "balance")).toBeLessThan(seen.findIndex((s) => s.which === "moonshot"));
  });
  it("voucher below the reserve -> 'free credit used up', even with plenty of cash; model never called", async () => {
    moonOnly();
    moonBalance = bal(0.49, 500);
    const a = await ask();
    expect(a.data.ok).toBe(false);
    expect(a.data.status).toMatchObject({ state: "unavailable", reason: "budget" });
    expect(calls()).toBe(0);
    const s = await (await tutorRoute.GET(req("GET"))).json();
    expect(s.status).toMatchObject({ state: "unavailable", reason: "budget" });
  });
  it("voucher above the reserve but not reserve + this request's worst case -> refused", async () => {
    moonOnly();
    moonBalance = bal(0.505, 100);
    expect((await ask()).data.status).toMatchObject({ reason: "budget" });
    expect(calls()).toBe(0);
  });
  it("balance endpoint failure -> fail closed (no model call)", async () => {
    moonOnly();
    for (const r of [{ status: 500, body: {} }, { status: 200, body: { status: false } }, { status: 200, body: { data: { voucher_balance: "lots" } } }, { status: 401, body: {} }]) {
      __resetMoonshot();
      moonBalance = r;
      const a = await ask({}, `11.0.0.${Math.floor(Math.random() * 250)}`);
      expect(a.data.ok).toBe(false);
      expect(a.data.status).toMatchObject({ reason: "credit_check" });
    }
    expect(calls()).toBe(0);
  });
  it("a failing credit check falls through to the next provider rather than spending", async () => {
    configure({ ...both(), TUTOR_PROVIDERS: "moonshot,gateway", KIMI_API_KEY: "moon-test" });
    moonBalance = { status: 503, body: {} };
    expect((await ask()).data.servedBy).toBe("gateway");
    expect(calls()).toBe(0);
  });
  it("balance is cached ~60 s and local spending is subtracted until the next read", async () => {
    moonOnly({ TUTOR_MOONSHOT_RPM: "100" });
    const worst = worstCaseCostCny({ messages: [{ role: "user", content: "x".repeat(9000) }], maxOutputTokens: 800 });
    moonBalance = bal(0.5 + worst * 1.2);
    moon = () => ({ status: 200, body: { choices: [{ message: { content: "Try printing it first." } }], usage: { prompt_tokens: 3000, completion_tokens: 600 } } });
    expect((await ask({}, "12.0.0.1")).data.ok).toBe(true);
    const second = await ask({}, "12.0.0.2");
    expect(second.data.status).toMatchObject({ reason: "budget" });
    expect(seen.filter((s) => s.which === "balance")).toHaveLength(1);
    expect(calls()).toBe(1);
  });
  it("cash present and voucher fine -> answers (cash is simply ignored)", async () => {
    moonOnly();
    moonBalance = bal(5, 100);
    expect((await ask()).data.servedBy).toBe("moonshot");
  });
  it("respects the upstream per-minute limit (Tier0: 3 RPM)", async () => {
    moonOnly();
    for (let i = 0; i < 3; i++) expect((await ask({}, `13.0.0.${i}`)).data.ok).toBe(true);
    expect((await ask({}, "13.0.0.9")).data.status).toMatchObject({ reason: "rate_limited" });
    expect(calls()).toBe(3);
  });
  it("the kimi-code key never goes to Moonshot unless configured, and no request without an access token", async () => {
    moonOnly();
    const a = await ask({}, undefined, { authorization: "" });
    expect(a.status).toBe(401);
    expect(seen.filter((s) => s.which === "balance" || s.which === "moonshot")).toHaveLength(0);
  });
});
