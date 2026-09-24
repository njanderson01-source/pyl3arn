import { describe, it, expect, beforeEach } from "vitest";
import { freshDb, Client } from "../helpers/api";
import type { Db } from "@/lib/db";
import * as signup from "@/app/api/auth/signup/route";
import * as login from "@/app/api/auth/login/route";
import * as logout from "@/app/api/auth/logout/route";
import * as guest from "@/app/api/auth/guest/route";
import * as claim from "@/app/api/auth/claim/route";
import * as password from "@/app/api/auth/password/route";
import * as me from "@/app/api/me/route";
import * as settings from "@/app/api/settings/route";
import * as attempts from "@/app/api/attempts/route";
import * as hints from "@/app/api/hints/route";
import * as check from "@/app/api/mastery-check/route";
import * as decision from "@/app/api/projects/decision/route";
import * as review from "@/app/api/review/route";
import * as dashboard from "@/app/api/dashboard/route";
import * as reset from "@/app/api/reset/route";
import * as code from "@/app/api/code/route";
import * as diag from "@/app/api/diagnostic/route";
import * as progress from "@/app/api/progress/route";
import * as events from "@/app/api/events/route";
import { getLesson, getProject, diagnostic } from "@content/index";

let db: Db;
beforeEach(async () => { db = await freshDb(); });

const lesson = getLesson("first-program")!;
const allPass = (ids: string[]) => ids.map((id) => ({ id, passed: true }));
const exIds = lesson.exercise.tests.map((t) => t.id);

async function signedUp(name = "ada_l") {
  const c = new Client();
  const r = await c.call(signup.POST, "POST", "/api/auth/signup", { username: name, password: "long enough pw" });
  expect(r.status).toBe(200);
  return c;
}

describe("auth", () => {
  it("signup sets an httpOnly session cookie and returns a CSRF token", async () => {
    const c = new Client();
    const r = await c.call(signup.POST, "POST", "/api/auth/signup", { username: "Grace_H", email: "g@example.com", password: "long enough pw" });
    expect(r.status).toBe(200);
    const setCookie = r.headers.getSetCookie()[0];
    expect(setCookie).toMatch(/pt_session=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=lax/i);
    const m = await c.call(me.GET, "GET", "/api/me");
    expect(m.data.user.username).toBe("grace_h");
    expect(m.data.csrfToken).toBe(c.csrf);
  });
  it("rejects duplicate usernames (case-insensitive) and weak input", async () => {
    await signedUp("dupe");
    const c = new Client();
    expect((await c.call(signup.POST, "POST", "/api/auth/signup", { username: "DUPE", password: "long enough pw" })).status).toBe(409);
    expect((await c.call(signup.POST, "POST", "/api/auth/signup", { username: "x", password: "long enough pw" })).status).toBe(400);
    expect((await c.call(signup.POST, "POST", "/api/auth/signup", { username: "okname", password: "short" })).status).toBe(400);
  });
  it("login by username or email; wrong password is a generic 401; logout clears session", async () => {
    const c0 = new Client();
    await c0.call(signup.POST, "POST", "/api/auth/signup", { username: "alan", email: "alan@example.com", password: "long enough pw" });
    const c = new Client();
    expect((await c.call(login.POST, "POST", "/api/auth/login", { login: "alan", password: "nope nope" })).data.error).toMatch(/incorrect/);
    expect((await c.call(login.POST, "POST", "/api/auth/login", { login: "nobody", password: "nope nope" })).status).toBe(401);
    expect((await c.call(login.POST, "POST", "/api/auth/login", { login: "ALAN@example.com", password: "long enough pw" })).status).toBe(200);
    expect((await c.call(me.GET, "GET", "/api/me")).data.user.username).toBe("alan");
    await c.call(logout.POST, "POST", "/api/auth/logout", {});
    expect((await c.call(me.GET, "GET", "/api/me")).data.user).toBeNull();
  });
  it("rate-limits repeated failed logins per account", async () => {
    await signedUp("target");
    const statuses: number[] = [];
    for (let i = 0; i < 10; i++) {
      const c = new Client(); // different IPs
      statuses.push((await c.call(login.POST, "POST", "/api/auth/login", { login: "target", password: "wrong wrong" })).status);
    }
    expect(statuses.slice(0, 8).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(8)).toEqual([429, 429]);
  });
  it("guest accounts can be claimed, keeping progress", async () => {
    const c = new Client();
    await c.call(guest.POST, "POST", "/api/auth/guest", {});
    await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.exercise.id, code: "x", results: allPass(exIds) });
    expect((await c.call(claim.POST, "POST", "/api/auth/claim", { username: "was_guest", password: "long enough pw" })).status).toBe(200);
    const c2 = new Client();
    await c2.call(login.POST, "POST", "/api/auth/login", { login: "was_guest", password: "long enough pw" });
    const p = await c2.call(progress.GET, "GET", "/api/progress");
    expect(p.data.lessons["first-program"].status).toBe("in_progress");
  });
  it("changing password signs out other sessions", async () => {
    const a = await signedUp("pw_user");
    const b = new Client();
    await b.call(login.POST, "POST", "/api/auth/login", { login: "pw_user", password: "long enough pw" });
    expect((await a.call(password.POST, "POST", "/api/auth/password", { current: "long enough pw", next: "an even longer pw" })).status).toBe(200);
    expect((await b.call(me.GET, "GET", "/api/me")).data.user).toBeNull();
    expect((await a.call(me.GET, "GET", "/api/me")).data.user.username).toBe("pw_user");
  });
});

describe("CSRF and origin protection", () => {
  it("requires the CSRF token for authenticated mutations", async () => {
    const c = await signedUp();
    const body = { theme: "dark", fontSize: 16, extraKeys: true, reducedMotion: false, tutorEnabled: true, autosave: true };
    expect((await c.call(settings.PUT, "PUT", "/api/settings", body, { "x-csrf-token": "wrong" })).status).toBe(403);
    expect((await c.call(settings.PUT, "PUT", "/api/settings", body, { origin: "https://evil.example" })).status).toBe(403);
    expect((await c.call(settings.PUT, "PUT", "/api/settings", body, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await c.call(settings.PUT, "PUT", "/api/settings", body, { "content-type": "text/plain" })).status).toBe(415);
    expect((await c.call(settings.PUT, "PUT", "/api/settings", body)).status).toBe(200);
    expect((await c.call(settings.GET, "GET", "/api/settings")).data.settings.theme).toBe("dark");
  });
  it("validates settings strictly", async () => {
    const c = await signedUp();
    expect((await c.call(settings.PUT, "PUT", "/api/settings", { theme: "neon" })).status).toBe(400);
    expect((await c.call(settings.PUT, "PUT", "/api/settings", { theme: "dark", fontSize: 16, extraKeys: true, reducedMotion: false, tutorEnabled: true, autosave: true, apiKey: "x" })).status).toBe(400);
  });
  it("rejects unauthenticated access", async () => {
    const c = new Client();
    expect((await c.call(dashboard.GET, "GET", "/api/dashboard")).status).toBe(401);
  });
});

describe("attempts, hints, mastery and review", () => {
  it("validates test ids against content and computes pass on the server", async () => {
    const c = await signedUp();
    expect((await c.call(attempts.POST, "POST", "/api/attempts", { itemId: "nope", code: "", results: [] })).status).toBe(404);
    expect((await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.exercise.id, code: "", results: [{ id: "fake", passed: true }] })).status).toBe(400);
    const partial = exIds.map((id, i) => ({ id, passed: i > 0 }));
    const r = await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.exercise.id, code: "print()", results: partial, errorType: "NameError" });
    expect(r.data.passed).toBe(false);
    expect(r.data.testsPassed).toBe(exIds.length - 1);
  });
  it("gates hints in order and the solution behind 3 hints + an attempt", async () => {
    const c = await signedUp();
    const item = lesson.exercise.id;
    const h0 = await c.call(hints.GET, "GET", `/api/hints?itemId=${item}`);
    expect(h0.data).toMatchObject({ level: 0, hints: [], solution: null });
    expect((await c.call(hints.POST, "POST", "/api/hints", { itemId: item, level: 2 })).status).toBe(409);
    for (const level of [1, 2, 3]) expect((await c.call(hints.POST, "POST", "/api/hints", { itemId: item, level })).data.hints).toHaveLength(level);
    expect((await c.call(hints.POST, "POST", "/api/hints", { itemId: item, level: 4 })).data.code).toBe("attempt_first");
    await c.call(attempts.POST, "POST", "/api/attempts", { itemId: item, code: "", results: exIds.map((id) => ({ id, passed: false })) });
    const sol = await c.call(hints.POST, "POST", "/api/hints", { itemId: item, level: 4 });
    expect(sol.data.solution.code).toBe(lesson.exercise.solution.code);
    // Revealing a solution schedules review and later passes are flagged.
    const pass = await c.call(attempts.POST, "POST", "/api/attempts", { itemId: item, code: "", results: allPass(exIds) });
    expect(pass.data).toMatchObject({ passed: true, solutionViewed: true, hintsUsed: 3 });
    const q = await c.call(review.GET, "GET", "/api/review");
    expect(q.data.queue.map((x: { conceptId: string }) => x.conceptId)).toContain("python-basics");
  });
  it("mastery check is graded server-side; exercise + check completes the lesson and raises mastery", async () => {
    const c = await signedUp();
    const wrong = Object.fromEntries(lesson.masteryCheck.map((q) => [q.id, (q.answer + 1) % q.choices.length]));
    const bad = await c.call(check.POST, "POST", "/api/mastery-check", { lessonId: lesson.id, answers: wrong });
    expect(bad.data.passed).toBe(false);
    await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.exercise.id, code: "", results: allPass(exIds) });
    await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.drill.id, code: "", results: allPass(lesson.drill.tests.map((t) => t.id)) });
    const right = Object.fromEntries(lesson.masteryCheck.map((q) => [q.id, q.answer]));
    const ok = await c.call(check.POST, "POST", "/api/mastery-check", { lessonId: lesson.id, answers: right });
    expect(ok.data).toMatchObject({ passed: true, lessonCompleted: true });
    const p = await c.call(progress.GET, "GET", "/api/progress");
    expect(p.data.lessons["first-program"].status).toBe("completed");
    const pb = p.data.mastery.find((m: { conceptId: string }) => m.conceptId === "python-basics");
    expect(pb.level).toBe(4); // exercise + drill (2 clean items) + check
  });
  it("three failures schedule a review and mark the concept as needing review", async () => {
    const c = await signedUp();
    let last;
    for (let i = 0; i < 3; i++) last = await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.exercise.id, code: "", results: exIds.map((id) => ({ id, passed: false })) });
    expect(last!.data.events).toContain("review_scheduled");
    const d = await c.call(dashboard.GET, "GET", "/api/dashboard");
    expect(d.data.weaknesses.map((w: { conceptId: string }) => w.conceptId)).toContain("python-basics");
    expect(d.data.dueReviews).toBeGreaterThanOrEqual(1);
  });
  it("recurring run errors are tracked as mistakes", async () => {
    const c = await signedUp();
    for (let i = 0; i < 3; i++) await c.call(events.POST, "POST", "/api/events", { type: "run_error", errorType: "IndexError", concepts: ["lists"] });
    await c.call(events.POST, "POST", "/api/events", { type: "run_error", errorType: "<script>", concepts: [] });
    const d = await c.call(dashboard.GET, "GET", "/api/dashboard");
    expect(d.data.mistakes[0]).toMatchObject({ errorType: "IndexError", count: 3, conceptId: "lists" });
    expect(d.data.mistakes.some((m: { errorType: string }) => m.errorType.includes("<"))).toBe(false);
  });
});

describe("projects", () => {
  it("requires a decision, locks milestones in order, and locks decisions after completion", async () => {
    const c = await signedUp();
    const p = getProject("text-analyzer")!;
    const [m1, m2] = p.milestones;
    const ids = (m: typeof m1) => m.tests.map((t) => t.id);
    expect((await c.call(attempts.POST, "POST", "/api/attempts", { itemId: m1.id, code: "", results: allPass(ids(m1)) })).data.code).toBe("decision_required");
    expect((await c.call(attempts.POST, "POST", "/api/attempts", { itemId: m2.id, code: "", results: allPass(ids(m2)) })).data.code).toBe("locked");
    expect((await c.call(decision.POST, "POST", "/api/projects/decision", { projectId: p.id, milestoneId: m1.id, optionId: "bogus" })).status).toBe(400);
    await c.call(decision.POST, "POST", "/api/projects/decision", { projectId: p.id, milestoneId: m1.id, optionId: m1.decision!.options[0].id });
    expect((await c.call(attempts.POST, "POST", "/api/attempts", { itemId: m1.id, code: "", results: allPass(ids(m1)) })).data.passed).toBe(true);
    expect((await c.call(decision.POST, "POST", "/api/projects/decision", { projectId: p.id, milestoneId: m1.id, optionId: m1.decision!.options[1].id })).status).toBe(409);
    expect((await c.call(attempts.POST, "POST", "/api/attempts", { itemId: m2.id, code: "", results: allPass(ids(m2)) })).data.passed).toBe(true);
  });
});

describe("code saves, diagnostic, reset", () => {
  it("saves and loads code per context with size limits", async () => {
    const c = await signedUp();
    expect((await c.call(code.PUT, "PUT", "/api/code", { key: "lab:scratch", code: "print(1)", stdin: "" })).status).toBe(200);
    expect((await c.call(code.GET, "GET", "/api/code?key=lab:scratch")).data.code).toBe("print(1)");
    expect((await c.call(code.PUT, "PUT", "/api/code", { key: "../etc", code: "x" })).status).toBe(400);
    expect((await c.call(code.PUT, "PUT", "/api/code", { key: "lab:big", code: "x".repeat(100_001) })).status).toBe(400);
    const other = await signedUp("someone_else");
    expect((await other.call(code.GET, "GET", "/api/code?key=lab:scratch")).data.code).toBeNull();
  });
  it("diagnostic recommends the first lesson of the first wrong answer and never grants mastery", async () => {
    const c = await signedUp();
    const answers = Object.fromEntries(diagnostic.map((q) => [q.id, q.lesson === "dicts" ? -1 : q.answer]));
    const r = await c.call(diag.POST, "POST", "/api/diagnostic", { answers });
    expect(r.data.recommendedLesson).toBe("dicts");
    const p = await c.call(progress.GET, "GET", "/api/progress");
    expect(p.data.mastery.every((m: { level: number }) => m.level === 0)).toBe(true);
  });
  it("reset requires the typed confirmation and wipes progress", async () => {
    const c = await signedUp();
    await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.exercise.id, code: "", results: allPass(exIds) });
    expect((await c.call(reset.POST, "POST", "/api/reset", { confirm: "yes" })).status).toBe(400);
    expect((await c.call(reset.POST, "POST", "/api/reset", { confirm: "RESET" })).status).toBe(200);
    const n = await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM attempts`);
    expect(Number(n?.n)).toBe(0);
  });
});
