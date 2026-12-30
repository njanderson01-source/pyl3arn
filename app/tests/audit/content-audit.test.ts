/**
 * Independent content audit (ship-readiness review). Grades every exercise, drill, review item and project
 * milestone in real CPython (Pyodide, same sandbox.py as the browser) and records counts to
 * audit-content.json at the repo root. Run: npx vitest run --dir tests/audit
 */
import { test, expect, beforeAll } from "vitest";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { getSandbox, type PythonSandbox } from "../helpers/pyodide-node";
import * as C from "@content/index";

let sb: PythonSandbox;
beforeAll(async () => { sb = await getSandbox(); }, 120_000);

type Item = { id: string; tests: { id: string; name: string; code: string }[]; stdin?: string; files?: Record<string, string>; argv?: string[] };
const grade = (code: string, it: Item, dec: Record<string, string> = {}) => sb.grade(code, it.tests, it.stdin ?? "", it.files ?? {}, dec, it.argv ?? []);
const allPass = (r: ReturnType<typeof grade>) => r.results.length > 0 && r.results.every((x) => x.passed);
const anyFail = (r: ReturnType<typeof grade>) => r.results.some((x) => !x.passed);

test("content audit: every gradable item, all 12 lesson parts, diagnostic/review references", () => {
  const problems: string[] = [];
  const counts: Record<string, { total: number; solutionPasses: number; starterFails: number; emptyFails: number; deterministic: number }> = {};
  const bump = (k: string, f: keyof (typeof counts)[string], ok: boolean) => { counts[k] ??= { total: 0, solutionPasses: 0, starterFails: 0, emptyFails: 0, deterministic: 0 }; if (ok) counts[k][f]++; };

  // 12 lesson parts (SPEC §3) must all be present and non-trivial.
  const PARTS = ["objective", "whyItMatters", "explanation", "syntax", "example", "reverseEngineering", "prediction", "experiment", "exercise", "drill", "explainBack", "masteryCheck"] as const;
  let lessonsComplete = 0;
  for (const l of C.lessons) {
    const missing = PARTS.filter((p) => { const v = (l as Record<string, unknown>)[p]; return v == null || (typeof v === "string" && v.trim().length < 20) || (Array.isArray(v) && v.length === 0); });
    if (missing.length) problems.push(`${l.id}: missing parts ${missing.join(",")}`); else lessonsComplete++;
    if (l.prediction.answer >= l.prediction.choices.length) problems.push(`${l.id}: prediction answer out of range`);
    for (const q of l.masteryCheck) if (q.answer >= q.choices.length) problems.push(`${q.id}: answer out of range`);
    for (const q of l.masteryCheck) if (!l.concepts.includes(q.concept) && !C.getConcept(q.concept)) problems.push(`${q.id}: unknown concept ${q.concept}`);
  }

  const check = (kind: string, it: Item & { starter: string; solution: { code: string } }, dec: Record<string, string> = {}, sol = it.solution.code) => {
    counts[kind] ??= { total: 0, solutionPasses: 0, starterFails: 0, emptyFails: 0, deterministic: 0 };
    counts[kind].total++;
    const s1 = grade(sol, it, dec);
    bump(kind, "solutionPasses", allPass(s1));
    if (!allPass(s1)) problems.push(`${kind} ${it.id}: solution fails ${JSON.stringify(s1.results.filter((x) => !x.passed).map((x) => x.id))} ${s1.error?.type ?? ""}`);
    const s2 = grade(sol, it, dec);
    bump(kind, "deterministic", JSON.stringify(s1.results) === JSON.stringify(s2.results));
    const st = grade(it.starter, it, dec);
    bump(kind, "starterFails", anyFail(st));
    if (!anyFail(st)) problems.push(`${kind} ${it.id}: starter already passes`);
    const empty = grade("", it, dec);
    bump(kind, "emptyFails", anyFail(empty));
    if (!anyFail(empty)) problems.push(`${kind} ${it.id}: EMPTY code passes (vacuous tests)`);
  };

  for (const l of C.lessons) check("exercise", l.exercise);
  for (const d of C.allDrills) check("drill", { ...d, starter: d.buggyCode });
  for (const r of C.reviewItems) check("review", r);
  for (const p of C.projects) for (const m of p.milestones) {
    const opts = m.decision ? m.decision.options.map((o) => o.id) : [null];
    for (const opt of opts) {
      const dec = m.decision && opt ? { [m.decision.id]: opt } : {};
      check("milestone", m as never, dec, (opt && m.altSolutions?.[opt]?.code) || m.solution.code);
    }
  }

  // Diagnostic and review items resolve to real lessons/concepts.
  const lessonIds = new Set(C.lessons.map((l) => l.id));
  const diagOk = C.diagnostic.filter((q) => lessonIds.has(q.lesson) && C.getConcept(q.concept) && q.answer < q.choices.length).length;
  const reviewOk = C.reviewItems.filter((r) => C.getConcept(r.concept)).length;
  const conceptsWithReview = C.concepts.filter((c) => C.reviewItems.some((r) => r.concept === c.id)).length;

  const summary = {
    at: new Date().toISOString(),
    lessons: C.lessons.length, lessonsWithAll12Parts: lessonsComplete, stages: C.stages.length, concepts: C.concepts.length,
    drillsTotal: C.allDrills.length, lessonDrills: C.lessons.length, extraDrills: C.extraDrills.length,
    projects: C.projects.length, milestones: C.projects.reduce((n, p) => n + p.milestones.length, 0),
    diagnostic: { total: C.diagnostic.length, resolved: diagOk }, reviewItems: { total: C.reviewItems.length, resolved: reviewOk }, conceptsWithReviewItem: conceptsWithReview,
    grading: counts, problems,
  };
  writeFileSync(resolve(import.meta.dirname, "..", "..", "..", "audit-content.json"), JSON.stringify(summary, null, 2));
  expect(problems).toEqual([]);
}, 600_000);
