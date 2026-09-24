// Runs the real Postgres driver (pg + our dialect layer) against PGlite (Postgres compiled to WASM)
// exposed over the Postgres wire protocol, so production SQL is exercised without a hosted database.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { createPostgresDb, toPgPlaceholders } from "@/lib/db/postgres";
import { migrate, schemaVersion, LATEST_SCHEMA_VERSION } from "@/lib/db/migrations";
import { __setDbForTests, type Db } from "@/lib/db";
import { Client } from "../helpers/api";
import * as signup from "@/app/api/auth/signup/route";
import * as login from "@/app/api/auth/login/route";
import * as attempts from "@/app/api/attempts/route";
import * as hints from "@/app/api/hints/route";
import * as check from "@/app/api/mastery-check/route";
import * as dashboard from "@/app/api/dashboard/route";
import * as review from "@/app/api/review/route";
import * as code from "@/app/api/code/route";
import * as reset from "@/app/api/reset/route";
import * as decision from "@/app/api/projects/decision/route";
import { getLesson, getProject } from "@content/index";
import { rateLimit } from "@/lib/server/ratelimit";

let pglite: PGlite, server: PGLiteSocketServer, db: Db;
const port = 15432 + Math.floor(Math.random() * 1000);

beforeAll(async () => {
  pglite = await PGlite.create();
  server = new PGLiteSocketServer({ db: pglite, port, host: "127.0.0.1", maxConnections: 4 });
  await server.start();
  process.env.PG_POOL_MAX = "1";
  db = createPostgresDb(`postgres://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable`);
  await migrate(db);
  __setDbForTests(db);
}, 60_000);
afterAll(async () => { await db?.close(); await server?.stop(); await pglite?.close(); });

const lesson = getLesson("first-program")!;
const exIds = lesson.exercise.tests.map((t) => t.id);

describe("Postgres driver", () => {
  it("migrates idempotently", async () => {
    expect(await schemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(await migrate(db)).toEqual([]);
  });
  it("converts placeholders", () => {
    expect(toPgPlaceholders("SELECT ? , ?")).toBe("SELECT $1 , $2");
  });
  it("rolls back failed transactions", async () => {
    await expect(db.tx(async (t) => {
      await t.run(`INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, ?)`, ["tx-test", 1, 1]);
      throw new Error("boom");
    })).rejects.toThrow("boom");
    expect(await db.get(`SELECT * FROM rate_limits WHERE key = ?`, ["tx-test"])).toBeUndefined();
  });
  it("rate limiter upsert works", async () => {
    const r = [];
    for (let i = 0; i < 4; i++) r.push((await rateLimit(db, "pg-rl", 3, 60_000)).ok);
    expect(r).toEqual([true, true, true, false]);
  });
  it("full learning flow through the API", async () => {
    const c = new Client();
    expect((await c.call(signup.POST, "POST", "/api/auth/signup", { username: "pg_user", password: "long enough pw" })).status).toBe(200);
    expect((await new Client().call(signup.POST, "POST", "/api/auth/signup", { username: "PG_USER", password: "long enough pw" })).status).toBe(409);
    const c2 = new Client();
    expect((await c2.call(login.POST, "POST", "/api/auth/login", { login: "pg_user", password: "long enough pw" })).status).toBe(200);

    for (const level of [1, 2, 3]) expect((await c.call(hints.POST, "POST", "/api/hints", { itemId: lesson.exercise.id, level })).status).toBe(200);
    for (let i = 0; i < 3; i++) await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.exercise.id, code: "x", results: exIds.map((id) => ({ id, passed: false })), errorType: "NameError" });
    const pass = await c.call(attempts.POST, "POST", "/api/attempts", { itemId: lesson.exercise.id, code: "x", results: exIds.map((id) => ({ id, passed: true })) });
    expect(pass.data).toMatchObject({ passed: true, hintsUsed: 3 });
    const ck = await c.call(check.POST, "POST", "/api/mastery-check", { lessonId: lesson.id, answers: Object.fromEntries(lesson.masteryCheck.map((q) => [q.id, q.answer])) });
    expect(ck.data).toMatchObject({ passed: true, lessonCompleted: true });
    const q = await c.call(review.GET, "GET", "/api/review");
    expect(q.data.queue.length).toBeGreaterThan(0);
    const d = await c.call(dashboard.GET, "GET", "/api/dashboard");
    expect(d.status).toBe(200);
    expect(d.data.stats.lessonsCompleted).toBe(1);
    expect(d.data.mistakes[0].errorType).toBe("NameError");

    const p = getProject("text-analyzer")!;
    expect((await c.call(decision.POST, "POST", "/api/projects/decision", { projectId: p.id, milestoneId: p.milestones[0].id, optionId: p.milestones[0].decision!.options[0].id })).status).toBe(200);

    await c.call(code.PUT, "PUT", "/api/code", { key: "lab:scratch", code: "print('pg')", stdin: "" });
    await c.call(code.PUT, "PUT", "/api/code", { key: "lab:scratch", code: "print('pg2')", stdin: "" });
    expect((await c.call(code.GET, "GET", "/api/code?key=lab:scratch")).data.code).toBe("print('pg2')");
    expect((await c.call(reset.POST, "POST", "/api/reset", { confirm: "RESET" })).status).toBe(200);
    expect((await c.call(code.GET, "GET", "/api/code?key=lab:scratch")).data.code).toBeNull();
  });
});
