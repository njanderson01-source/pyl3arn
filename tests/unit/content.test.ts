import { describe, test, expect, beforeAll } from "vitest";
import { getSandbox, type PythonSandbox } from "../helpers/pyodide-node";
import * as C from "@content/index";
import { ERROR_TYPES } from "@content/schema";

let sb: PythonSandbox;
beforeAll(async () => { sb = await getSandbox(); });

const STRICT = process.env.CONTENT_STRICT !== "0";

describe("content structure", () => {
  test("has a coherent number of lessons, stages and projects", () => {
    if (!STRICT) return;
    expect(C.lessons.length).toBeGreaterThanOrEqual(18);
    expect(C.lessons.length).toBeLessThanOrEqual(30);
    expect(C.projects.length).toBeGreaterThanOrEqual(5);
    expect(C.projects.length).toBeLessThanOrEqual(7);
    expect(C.diagnostic.length).toBeGreaterThanOrEqual(5);
  });

  test("ids are globally unique", () => {
    const ids = [
      ...C.lessons.map((l) => l.id), ...C.projects.map((p) => p.id),
      ...[...C.gradableItems.keys()],
      ...C.lessons.flatMap((l) => l.masteryCheck.map((q) => q.id)),
      ...C.diagnostic.map((q) => q.id),
    ];
    const dupes = ids.filter((x, i) => ids.indexOf(x) !== i);
    expect(dupes).toEqual([]);
    const gradableCount = C.lessons.length * 2 + C.extraDrills.length + C.projects.reduce((n, p) => n + p.milestones.length, 0) + C.reviewItems.length;
    expect(C.gradableItems.size).toBe(gradableCount);
  });

  test("references point at existing lessons, concepts and stages", () => {
    const lessonIds = new Set(C.lessons.map((l) => l.id));
    const conceptIds = new Set(C.concepts.map((c) => c.id));
    const stageIds = new Set(C.stages.map((s) => s.id));
    for (const l of C.lessons) {
      expect(stageIds.has(l.stage), `${l.id} stage`).toBe(true);
      for (const p of l.prerequisites) expect(lessonIds.has(p), `${l.id} prereq ${p}`).toBe(true);
      for (const c of [...l.concepts, ...l.exercise.concepts, ...l.drill.concepts, ...l.masteryCheck.map((q) => q.concept)]) expect(conceptIds.has(c), `${l.id} concept ${c}`).toBe(true);
      // prerequisites must come earlier in the sequence
      const idx = C.lessons.indexOf(l);
      for (const p of l.prerequisites) expect(C.lessons.findIndex((x) => x.id === p)).toBeLessThan(idx);
    }
    for (const p of C.projects) {
      for (const c of p.concepts) expect(conceptIds.has(c), `${p.id} concept ${c}`).toBe(true);
      for (const l of p.prerequisites) expect(lessonIds.has(l), `${p.id} prereq ${l}`).toBe(true);
    }
    for (const r of C.reviewItems) expect(conceptIds.has(r.concept)).toBe(true);
    for (const q of C.diagnostic) expect(lessonIds.has(q.lesson)).toBe(true);
    for (const c of C.concepts) expect(stageIds.has(c.stage)).toBe(true);
  });

  test("every concept is taught by some lesson and has at least one review item", () => {
    if (!STRICT) return;
    for (const c of C.concepts) {
      expect(C.lessons.some((l) => l.concepts.includes(c.id)), `concept ${c.id} taught`).toBe(true);
      expect(C.reviewItems.some((r) => r.concept === c.id), `concept ${c.id} review item`).toBe(true);
    }
  });

  test("debugging drills cover every required error type", () => {
    if (!STRICT) return;
    const covered = new Set(C.allDrills.map((d) => d.errorType));
    for (const t of ERROR_TYPES) expect(covered.has(t), `drill for ${t}`).toBe(true);
  });

  test("project milestones with decisions have valid alt solutions", () => {
    for (const p of C.projects) for (const m of p.milestones) {
      for (const key of Object.keys(m.altSolutions ?? {})) {
        expect(m.decision?.options.some((o) => o.id === key), `${m.id} alt ${key}`).toBe(true);
      }
    }
  });
});

describe("content behaviour in real Python (Pyodide)", () => {
  test("lesson examples, predictions and experiments run without errors", () => {
    for (const l of C.lessons) {
      for (const [part, block] of [["example", l.example], ["prediction", l.prediction], ["experiment", l.experiment]] as const) {
        if (part === "experiment" && l.experiment.infinite) continue;
        const r = sb.run(block.code, block.stdin ?? "", block.files ?? {}, block.argv ?? []);
        expect(r.error, `${l.id} ${part}: ${r.error?.traceback}`).toBeNull();
      }
    }
  });

  test("prediction answers match the real output when the question asks for output", () => {
    for (const l of C.lessons) {
      if (!/print|output/i.test(l.prediction.question) || l.prediction.stdin) continue;
      const r = sb.run(l.prediction.code, l.prediction.stdin ?? "", l.prediction.files ?? {}, l.prediction.argv ?? []);
      const expected = l.prediction.choices[l.prediction.answer];
      expect(r.output.trim(), `${l.id} prediction`).toBe(expected.trim());
    }
  });

  const gradeAll = (label: string, code: string, item: { tests: { id: string; name: string; code: string }[]; stdin?: string; files?: Record<string, string>; argv?: string[] }, decisions: Record<string, string> = {}) =>
    sb.grade(code, item.tests, item.stdin ?? "", item.files ?? {}, decisions, item.argv ?? []);

  test("exercise solutions pass all tests and starters do not", () => {
    for (const l of C.lessons) {
      const ex = l.exercise;
      const sol = gradeAll(ex.id, ex.solution.code, ex);
      const failed = sol.results.filter((r) => !r.passed);
      expect(failed, `${ex.id} solution: ${JSON.stringify(failed)} ${sol.error?.traceback ?? ""}`).toEqual([]);
      const st = gradeAll(ex.id, ex.starter, ex);
      expect(st.results.some((r) => !r.passed), `${ex.id} starter should fail`).toBe(true);
    }
  });

  test("drills: buggy code fails, fixed code passes", () => {
    for (const d of C.allDrills) {
      const bug = gradeAll(d.id, d.buggyCode, d);
      expect(bug.results.some((r) => !r.passed), `${d.id} buggy should fail`).toBe(true);
      if (["SyntaxError", "NameError", "TypeError", "IndexError", "KeyError", "ValueError"].includes(d.errorType)) {
        expect(bug.error?.type, `${d.id} should raise ${d.errorType}`).toMatch(new RegExp(d.errorType === "SyntaxError" ? "SyntaxError|IndentationError" : d.errorType === "NameError" ? "NameError|UnboundLocalError" : d.errorType === "ValueError" ? "ValueError|JSONDecodeError" : d.errorType));
      }
      const fix = gradeAll(d.id, d.solution.code, d);
      const failed = fix.results.filter((r) => !r.passed);
      expect(failed, `${d.id} fix: ${JSON.stringify(failed)} ${fix.error?.traceback ?? ""}`).toEqual([]);
    }
  });

  test("review items: solution passes, starter fails", () => {
    for (const r of C.reviewItems) {
      const sol = gradeAll(r.id, r.solution.code, r);
      const failed = sol.results.filter((x) => !x.passed);
      expect(failed, `${r.id}: ${JSON.stringify(failed)} ${sol.error?.traceback ?? ""}`).toEqual([]);
      expect(gradeAll(r.id, r.starter, r).results.some((x) => !x.passed), `${r.id} starter should fail`).toBe(true);
    }
  });

  test("project milestones: solutions pass for every decision option, starters fail", () => {
    for (const p of C.projects) for (const m of p.milestones) {
      const options = m.decision ? m.decision.options.map((o) => o.id) : [null];
      for (const opt of options) {
        const decisions = m.decision && opt ? { [m.decision.id]: opt } : {};
        const code = (opt && m.altSolutions?.[opt]?.code) || m.solution.code;
        const res = gradeAll(m.id, code, m, decisions);
        const failed = res.results.filter((x) => !x.passed);
        expect(failed, `${m.id} [${opt}]: ${JSON.stringify(failed)} ${res.error?.traceback ?? ""}`).toEqual([]);
      }
      const st = gradeAll(m.id, m.starter, m, m.decision ? { [m.decision.id]: m.decision.options[0].id } : {});
      expect(st.results.some((x) => !x.passed), `${m.id} starter should fail`).toBe(true);
    }
  });
});
