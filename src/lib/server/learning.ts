import "server-only";
import type { Db } from "@/lib/db";
import {
  lessons, projects, concepts, stages, diagnostic, gradableItems, getLesson, getProject, getConcept, reviewItems,
  type GradableItem,
} from "@content/index";
import { computeMastery, nextInterval, type AttemptEvidence } from "./mastery";
import { HttpError } from "./http";
import { DAY, newId, now, parseJson, dayKey } from "./util";

export const LESSON_STEPS = ["objective", "explanation", "syntax", "example", "reverse", "prediction", "experiment", "exercise", "drill", "explain", "check"] as const;

/** Error names the client may report. Anything else is stored as "Other". */
export const REPORTABLE_ERRORS = new Set([
  "SyntaxError", "IndentationError", "TabError", "NameError", "TypeError", "IndexError", "KeyError", "ValueError",
  "AttributeError", "ZeroDivisionError", "FileNotFoundError", "ImportError", "ModuleNotFoundError", "RecursionError",
  "UnboundLocalError", "AssertionError", "StopIteration", "OverflowError", "RuntimeError", "JSONDecodeError",
  "ConnectionError", "HTTPError", "RateLimitError", "APIError", "OutputLimitExceeded", "Timeout", "EOFError", "UnicodeDecodeError",
  "WrongCondition", "WrongLoop", "WrongReturn", "WrongAssumption", "TestFailure",
]);
export const normaliseError = (e?: string | null) => (e ? (REPORTABLE_ERRORS.has(e) ? e : "Other") : null);

// ---------- activity ----------
export async function logActivity(db: Db, userId: string, type: string, summary: string, ref?: string) {
  await db.run(`INSERT INTO activity (id, user_id, type, ref, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)`, [newId(), userId, type, ref ?? null, summary.slice(0, 300), now()]);
}

// ---------- lessons ----------
export async function touchLesson(db: Db, userId: string, lessonId: string, step?: string) {
  if (!getLesson(lessonId)) throw new HttpError(404, "not_found", "Unknown lesson.");
  if (step && !(LESSON_STEPS as readonly string[]).includes(step)) throw new HttpError(400, "invalid", "Unknown step.");
  const t = now();
  const row = await db.get<{ status: string; steps_json: string }>(`SELECT status, steps_json FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`, [userId, lessonId]);
  if (!row) {
    await db.run(`INSERT INTO lesson_progress (user_id, lesson_id, status, steps_json, started_at, updated_at) VALUES (?, ?, 'in_progress', ?, ?, ?)`,
      [userId, lessonId, JSON.stringify(step ? [step] : []), t, t]);
    await logActivity(db, userId, "lesson_started", `Started “${getLesson(lessonId)!.title}”`, lessonId);
    await recomputeMastery(db, userId, getLesson(lessonId)!.concepts);
    return;
  }
  const steps = new Set(parseJson<string[]>(row.steps_json, []));
  if (step) steps.add(step);
  await db.run(`UPDATE lesson_progress SET steps_json = ?, updated_at = ? WHERE user_id = ? AND lesson_id = ?`, [JSON.stringify([...steps]), t, userId, lessonId]);
}

async function maybeCompleteLesson(db: Db, userId: string, lessonId: string) {
  const lesson = getLesson(lessonId);
  if (!lesson) return false;
  const row = await db.get<{ status: string }>(`SELECT status FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`, [userId, lessonId]);
  if (row?.status === "completed") return false;
  const ex = await db.get(`SELECT 1 AS x FROM attempts WHERE user_id = ? AND item_id = ? AND passed = 1 LIMIT 1`, [userId, lesson.exercise.id]);
  const ck = await db.get(`SELECT 1 AS x FROM attempts WHERE user_id = ? AND item_id = ? AND passed = 1 LIMIT 1`, [userId, `check:${lessonId}`]);
  if (!ex || !ck) return false;
  const t = now();
  if (!row) await touchLesson(db, userId, lessonId);
  await db.run(`UPDATE lesson_progress SET status = 'completed', completed_at = ?, updated_at = ? WHERE user_id = ? AND lesson_id = ?`, [t, t, userId, lessonId]);
  await logActivity(db, userId, "lesson_completed", `Completed “${lesson.title}”`, lessonId);
  return true;
}

// ---------- hints ----------
export async function unlockedHintLevel(db: Db, userId: string, itemId: string) {
  const r = await db.get<{ m: number | null }>(`SELECT MAX(level) AS m FROM hint_usage WHERE user_id = ? AND item_id = ?`, [userId, itemId]);
  return Number(r?.m ?? 0);
}

async function decisionFor(db: Db, userId: string, item: GradableItem) {
  if (!item.projectId || !item.decisionId) return undefined;
  const p = await db.get<{ decisions_json: string }>(`SELECT decisions_json FROM projects WHERE user_id = ? AND project_id = ?`, [userId, item.projectId]);
  return parseJson<Record<string, string>>(p?.decisions_json, {})[item.decisionId];
}

async function solutionFor(db: Db, userId: string, item: GradableItem) {
  const d = await decisionFor(db, userId, item);
  return (d && item.altSolutions?.[d]) || item.solution;
}

/** Returns hint texts already unlocked (1..3) and the solution if revealed (level 4). */
export async function hintState(db: Db, userId: string, itemId: string) {
  const item = gradableItems.get(itemId);
  if (!item) throw new HttpError(404, "not_found", "Unknown item.");
  const level = await unlockedHintLevel(db, userId, itemId);
  const attempts = await attemptCount(db, userId, itemId);
  return {
    level,
    hints: item.hints.slice(0, Math.min(level, 3)),
    solution: level >= 4 ? await solutionFor(db, userId, item) : null,
    canRevealSolution: level >= 3 && attempts >= 1,
    attempts,
  };
}

async function attemptCount(db: Db, userId: string, itemId: string) {
  const r = await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM attempts WHERE user_id = ? AND item_id = ?`, [userId, itemId]);
  return Number(r?.n ?? 0);
}

/** Server-side hint gating: hint n needs hint n-1; the solution (level 4) needs all 3 hints and at least one attempt. */
export async function unlockHint(db: Db, userId: string, itemId: string, level: number) {
  const item = gradableItems.get(itemId);
  if (!item) throw new HttpError(404, "not_found", "Unknown item.");
  const current = await unlockedHintLevel(db, userId, itemId);
  if (level <= current) return hintState(db, userId, itemId);
  if (level !== current + 1) throw new HttpError(409, "hint_order", "Hints unlock one at a time.");
  if (level === 4 && (await attemptCount(db, userId, itemId)) < 1) {
    throw new HttpError(409, "attempt_first", "Try running the tests at least once before revealing the solution.");
  }
  await db.run(`INSERT INTO hint_usage (user_id, item_id, level, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING`, [userId, itemId, level, now()]);
  if (level === 4) {
    for (const c of item.concepts) await scheduleReview(db, userId, c, "solution", now() + DAY, itemId);
    await recomputeMastery(db, userId, item.concepts);
  }
  return hintState(db, userId, itemId);
}

// ---------- mistakes ----------
export async function recordMistake(db: Db, userId: string, errorType: string, conceptIds: string[], example?: string) {
  const keys = conceptIds.length ? conceptIds : ["general"];
  for (const c of keys) {
    const key = `${errorType}:${c}`;
    await db.run(
      `INSERT INTO mistakes (user_id, mistake_key, concept_id, count, example, last_seen_at) VALUES (?, ?, ?, 1, ?, ?)
       ON CONFLICT (user_id, mistake_key) DO UPDATE SET count = mistakes.count + 1, example = excluded.example, last_seen_at = excluded.last_seen_at`,
      [userId, key, c === "general" ? null : c, (example ?? "").slice(0, 300), now()]);
    const r = await db.get<{ count: number }>(`SELECT count FROM mistakes WHERE user_id = ? AND mistake_key = ?`, [userId, key]);
    if (c !== "general" && Number(r?.count) === 3) await scheduleReview(db, userId, c, "mistake", now(), undefined);
  }
}

// ---------- review ----------
export async function scheduleReview(db: Db, userId: string, conceptId: string, reason: string, dueAt: number, itemId?: string) {
  if (!getConcept(conceptId)) return;
  const t = now();
  const existing = await db.get<{ status: string; due_at: number }>(`SELECT status, due_at FROM review_items WHERE user_id = ? AND concept_id = ?`, [userId, conceptId]);
  if (!existing) {
    await db.run(`INSERT INTO review_items (id, user_id, concept_id, reason, status, due_at, interval_days, streak, last_item_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'active', ?, 1, 0, ?, ?, ?)`, [newId(), userId, conceptId, reason, dueAt, itemId ?? null, t, t]);
  } else if (reason !== "spaced") {
    // Struggle signals pull the review earlier and reset the streak.
    await db.run(`UPDATE review_items SET reason = ?, status = 'active', due_at = ?, streak = 0, interval_days = 1, updated_at = ? WHERE user_id = ? AND concept_id = ?`,
      [reason, Math.min(Number(existing.due_at), dueAt), t, userId, conceptId]);
  }
}

async function onReviewAttempt(db: Db, userId: string, conceptId: string, passed: boolean, clean: boolean) {
  const r = await db.get<{ streak: number }>(`SELECT streak FROM review_items WHERE user_id = ? AND concept_id = ?`, [userId, conceptId]);
  const t = now();
  if (!r) {
    if (passed) await db.run(`INSERT INTO review_items (id, user_id, concept_id, reason, status, due_at, interval_days, streak, created_at, updated_at) VALUES (?, ?, ?, 'spaced', 'active', ?, 3, 1, ?, ?)`,
      [newId(), userId, conceptId, t + 3 * DAY, t, t]);
    return;
  }
  if (passed && clean) {
    const streak = Number(r.streak) + 1;
    const interval = nextInterval(streak);
    await db.run(`UPDATE review_items SET streak = ?, interval_days = ?, due_at = ?, updated_at = ? WHERE user_id = ? AND concept_id = ?`, [streak, interval, t + interval * DAY, t, userId, conceptId]);
  } else if (!passed) {
    await db.run(`UPDATE review_items SET streak = 0, interval_days = 1, due_at = ?, updated_at = ? WHERE user_id = ? AND concept_id = ?`, [t + 10 * 60 * 1000, t, userId, conceptId]);
  }
}

export async function reviewQueue(db: Db, userId: string) {
  const rows = await db.all<{ concept_id: string; reason: string; due_at: number; streak: number; interval_days: number }>(
    `SELECT concept_id, reason, due_at, streak, interval_days FROM review_items WHERE user_id = ? AND status = 'active' ORDER BY due_at`, [userId]);
  const t = now();
  return rows.map((r) => {
    const item = reviewItems.find((x) => x.concept === r.concept_id);
    return {
      conceptId: r.concept_id, conceptTitle: getConcept(r.concept_id)?.title ?? r.concept_id, reason: r.reason,
      dueAt: Number(r.due_at), due: Number(r.due_at) <= t, streak: Number(r.streak), intervalDays: Number(r.interval_days), itemId: item?.id ?? null,
    };
  });
}

// ---------- mastery ----------
export async function recomputeMastery(db: Db, userId: string, conceptIds: string[]) {
  const changes: { conceptId: string; from: number; to: number }[] = [];
  const started = new Set((await db.all<{ lesson_id: string }>(`SELECT lesson_id FROM lesson_progress WHERE user_id = ?`, [userId])).map((r) => r.lesson_id));
  for (const conceptId of new Set(conceptIds)) {
    if (!getConcept(conceptId)) continue;
    const rows = await db.all<{ item_id: string; kind: string; passed: number; hints_used: number; solution_viewed: number; created_at: number; concepts_json: string }>(
      `SELECT item_id, kind, passed, hints_used, solution_viewed, created_at, concepts_json FROM attempts WHERE user_id = ? AND concepts_json LIKE ?`, [userId, `%"${conceptId}"%`]);
    const evidence: AttemptEvidence[] = rows.filter((r) => parseJson<string[]>(r.concepts_json, []).includes(conceptId)).map((r) => ({
      itemId: r.item_id, kind: r.kind, passed: !!Number(r.passed), hintsUsed: Number(r.hints_used), solutionViewed: !!Number(r.solution_viewed), createdAt: Number(r.created_at),
    }));
    // A revealed solution counts even before the next attempt is recorded.
    const reveals = (await db.all<{ item_id: string; created_at: number }>(`SELECT item_id, created_at FROM hint_usage WHERE user_id = ? AND level = 4`, [userId]))
      .filter((rv) => gradableItems.get(rv.item_id)?.concepts.includes(conceptId)).map((rv) => Number(rv.created_at));
    const lessonStarted = lessons.some((l) => l.concepts.includes(conceptId) && started.has(l.id));
    const res = computeMastery({ lessonStarted, attempts: evidence, reveals, now: now() });
    const prev = await db.get<{ level: number }>(`SELECT level FROM mastery WHERE user_id = ? AND concept_id = ?`, [userId, conceptId]);
    await db.run(`INSERT INTO mastery (user_id, concept_id, level, needs_review, evidence_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (user_id, concept_id) DO UPDATE SET level = excluded.level, needs_review = excluded.needs_review, evidence_json = excluded.evidence_json, updated_at = excluded.updated_at`,
      [userId, conceptId, res.level, res.needsReview ? 1 : 0, JSON.stringify(res.evidence), now()]);
    const from = Number(prev?.level ?? 0);
    if (from !== res.level) changes.push({ conceptId, from, to: res.level });
    if (res.level >= 4 && from < 4) await scheduleReview(db, userId, conceptId, "spaced", now() + DAY);
  }
  return changes;
}

export async function masteryMap(db: Db, userId: string) {
  const rows = await db.all<{ concept_id: string; level: number; needs_review: number; evidence_json: string }>(`SELECT concept_id, level, needs_review, evidence_json FROM mastery WHERE user_id = ?`, [userId]);
  const m = new Map(rows.map((r) => [r.concept_id, r]));
  return concepts.map((c) => {
    const r = m.get(c.id);
    return { conceptId: c.id, title: c.title, stage: c.stage, level: Number(r?.level ?? 0), needsReview: !!Number(r?.needs_review ?? 0), evidence: parseJson<Record<string, unknown>>(r?.evidence_json, {}) };
  });
}

// ---------- projects ----------
export async function projectState(db: Db, userId: string, projectId: string) {
  const p = getProject(projectId);
  if (!p) throw new HttpError(404, "not_found", "Unknown project.");
  const row = await db.get<{ status: string; completed_json: string; decisions_json: string; reflections_json: string }>(
    `SELECT status, completed_json, decisions_json, reflections_json FROM projects WHERE user_id = ? AND project_id = ?`, [userId, projectId]);
  return {
    status: row?.status ?? "not_started",
    completed: parseJson<string[]>(row?.completed_json, []),
    decisions: parseJson<Record<string, string>>(row?.decisions_json, {}),
    reflections: parseJson<Record<string, string>>(row?.reflections_json, {}),
  };
}

async function ensureProjectRow(db: Db, userId: string, projectId: string) {
  const t = now();
  const inserted = await db.run(`INSERT INTO projects (user_id, project_id, status, started_at, updated_at) VALUES (?, ?, 'in_progress', ?, ?) ON CONFLICT DO NOTHING`, [userId, projectId, t, t]);
  if (inserted.changes) await logActivity(db, userId, "project_started", `Started project “${getProject(projectId)!.title}”`, projectId);
}

export async function chooseDecision(db: Db, userId: string, projectId: string, milestoneId: string, optionId: string) {
  const p = getProject(projectId);
  const m = p?.milestones.find((x) => x.id === milestoneId);
  if (!p || !m) throw new HttpError(404, "not_found", "Unknown milestone.");
  if (!m.decision || !m.decision.options.some((o) => o.id === optionId)) throw new HttpError(400, "invalid", "Unknown option.");
  const st = await projectState(db, userId, projectId);
  if (st.completed.includes(milestoneId)) throw new HttpError(409, "locked", "This milestone is complete; its decision is locked in.");
  await ensureProjectRow(db, userId, projectId);
  st.decisions[m.decision.id] = optionId;
  await db.run(`UPDATE projects SET decisions_json = ?, updated_at = ? WHERE user_id = ? AND project_id = ?`, [JSON.stringify(st.decisions), now(), userId, projectId]);
  return projectState(db, userId, projectId);
}

export async function saveReflection(db: Db, userId: string, projectId: string, key: string, text: string) {
  const p = getProject(projectId);
  if (!p) throw new HttpError(404, "not_found", "Unknown project.");
  if (key !== "final" && !p.milestones.some((m) => m.id === key)) throw new HttpError(400, "invalid", "Unknown reflection.");
  await ensureProjectRow(db, userId, projectId);
  const st = await projectState(db, userId, projectId);
  st.reflections[key] = text;
  await db.run(`UPDATE projects SET reflections_json = ?, updated_at = ? WHERE user_id = ? AND project_id = ?`, [JSON.stringify(st.reflections), now(), userId, projectId]);
  return projectState(db, userId, projectId);
}

// ---------- attempts ----------
export interface AttemptInput {
  itemId: string;
  code: string;
  results: { id: string; passed: boolean }[];
  errorType?: string | null;
}

export async function recordAttempt(db: Db, userId: string, input: AttemptInput) {
  const item = gradableItems.get(input.itemId);
  if (!item) throw new HttpError(404, "not_found", "Unknown exercise.");
  const expected = new Set(item.testIds);
  const given = new Map(input.results.map((r) => [r.id, r.passed]));
  if (given.size !== expected.size || [...expected].some((id) => !given.has(id))) {
    throw new HttpError(400, "bad_results", "Test results don't match this exercise. Refresh and run the tests again.");
  }
  let decisions: Record<string, string> = {};
  if (item.kind === "milestone") {
    const p = getProject(item.projectId!)!;
    const idx = p.milestones.findIndex((m) => m.id === item.id);
    const st = await projectState(db, userId, p.id);
    if (idx > 0 && !st.completed.includes(p.milestones[idx - 1].id)) throw new HttpError(409, "locked", "Finish the previous milestone first.");
    if (item.decisionId && !st.decisions[item.decisionId]) throw new HttpError(409, "decision_required", "Make this milestone's design decision first.");
    decisions = st.decisions;
    await ensureProjectRow(db, userId, p.id);
  }
  const passed = [...given.values()].every(Boolean);
  const testsPassed = [...given.values()].filter(Boolean).length;
  const hintLevel = await unlockedHintLevel(db, userId, item.id);
  const hintsUsed = Math.min(hintLevel, 3);
  const solutionViewed = hintLevel >= 4;
  const errorType = passed ? null : normaliseError(input.errorType) ?? "TestFailure";
  const t = now();
  await db.run(`INSERT INTO attempts (id, user_id, kind, item_id, lesson_id, project_id, concepts_json, passed, tests_passed, tests_total, results_json, code, error_type, hints_used, solution_viewed, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId(), userId, item.kind, item.id, item.lessonId ?? null, item.projectId ?? null, JSON.stringify(item.concepts), passed ? 1 : 0, testsPassed, expected.size,
      JSON.stringify(input.results.map((r) => ({ id: r.id, passed: !!r.passed }))), input.code.slice(0, 100_000), errorType, hintsUsed, solutionViewed ? 1 : 0, t]);

  const events: string[] = [];
  if (!passed) {
    if (errorType && errorType !== "TestFailure") await recordMistake(db, userId, errorType, item.concepts, input.code.split("\n")[0]);
    const fails = await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM attempts WHERE user_id = ? AND item_id = ? AND passed = 0`, [userId, item.id]);
    if (Number(fails?.n) === 3) {
      for (const c of item.concepts) await scheduleReview(db, userId, c, "struggled", t, item.id);
      events.push("review_scheduled");
    }
  }
  const firstPass = passed && !(await db.get(`SELECT 1 AS x FROM attempts WHERE user_id = ? AND item_id = ? AND passed = 1 AND created_at < ? LIMIT 1`, [userId, item.id, t]));
  if (item.kind === "review") {
    const concept = reviewItems.find((r) => r.id === item.id)!.concept;
    await onReviewAttempt(db, userId, concept, passed, !solutionViewed && hintsUsed <= 1);
    if (passed) await logActivity(db, userId, "review_passed", `Reviewed ${getConcept(concept)?.title ?? concept}`, item.id);
  }
  if (firstPass && item.kind !== "review") await logActivity(db, userId, `${item.kind}_passed`, `Passed “${item.title}”`, item.id);
  let projectCompleted = false;
  if (passed && item.kind === "milestone") {
    const p = getProject(item.projectId!)!;
    const st = await projectState(db, userId, p.id);
    if (!st.completed.includes(item.id)) {
      st.completed.push(item.id);
      projectCompleted = p.milestones.every((m) => st.completed.includes(m.id));
      await db.run(`UPDATE projects SET completed_json = ?, status = ?, completed_at = ?, updated_at = ? WHERE user_id = ? AND project_id = ?`,
        [JSON.stringify(st.completed), projectCompleted ? "completed" : "in_progress", projectCompleted ? t : null, t, userId, p.id]);
      if (projectCompleted) await logActivity(db, userId, "project_completed", `Completed project “${p.title}”`, p.id);
    }
  }
  let lessonCompleted = false;
  if (item.lessonId) {
    await touchLesson(db, userId, item.lessonId, item.kind === "exercise" ? "exercise" : "drill");
    if (passed) lessonCompleted = await maybeCompleteLesson(db, userId, item.lessonId);
  }
  const masteryChanges = await recomputeMastery(db, userId, item.concepts);
  void decisions;
  return { passed, testsPassed, testsTotal: expected.size, hintsUsed, solutionViewed, masteryChanges, lessonCompleted, projectCompleted, events };
}

// ---------- mastery check ----------
export async function gradeMasteryCheck(db: Db, userId: string, lessonId: string, answers: Record<string, number>) {
  const lesson = getLesson(lessonId);
  if (!lesson) throw new HttpError(404, "not_found", "Unknown lesson.");
  const results = lesson.masteryCheck.map((q) => ({ id: q.id, correct: answers[q.id] === q.answer, answer: q.answer, explanation: q.explanation, chosen: answers[q.id] ?? null }));
  const correct = results.filter((r) => r.correct).length;
  const needed = Math.max(lesson.masteryCheck.length - 1, Math.ceil(lesson.masteryCheck.length * 0.8));
  const passed = correct >= needed;
  await db.run(`INSERT INTO attempts (id, user_id, kind, item_id, lesson_id, concepts_json, passed, tests_passed, tests_total, results_json, created_at) VALUES (?, ?, 'check', ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId(), userId, `check:${lessonId}`, lessonId, JSON.stringify(lesson.concepts), passed ? 1 : 0, correct, results.length, JSON.stringify(results.map((r) => ({ id: r.id, passed: r.correct }))), now()]);
  await touchLesson(db, userId, lessonId, "check");
  const lessonCompleted = passed ? await maybeCompleteLesson(db, userId, lessonId) : false;
  const masteryChanges = await recomputeMastery(db, userId, lesson.concepts);
  return { passed, correct, total: results.length, needed, results, lessonCompleted, masteryChanges };
}

// ---------- diagnostic ----------
export async function gradeDiagnostic(db: Db, userId: string, answers: Record<string, number>) {
  const results = diagnostic.map((q) => ({ id: q.id, correct: answers[q.id] === q.answer, answer: q.answer, explanation: q.explanation, lesson: q.lesson }));
  const wrongLessons = new Set(results.filter((r) => !r.correct).map((r) => r.lesson));
  const recommended = lessons.find((l) => wrongLessons.has(l.id)) ?? lessons.find((l) => l.stage === "data") ?? lessons[0];
  const summary = { taken_at: now(), score: results.filter((r) => r.correct).length, total: results.length, recommendedLesson: recommended.id };
  await db.run(`UPDATE users SET diagnostic_json = ?, updated_at = ? WHERE id = ?`, [JSON.stringify(summary), now(), userId]);
  await logActivity(db, userId, "diagnostic", `Diagnostic: ${summary.score}/${summary.total}`, recommended.id);
  return { ...summary, results };
}

// ---------- dashboard ----------
export async function lessonProgressMap(db: Db, userId: string) {
  const rows = await db.all<{ lesson_id: string; status: string; steps_json: string; updated_at: number }>(`SELECT lesson_id, status, steps_json, updated_at FROM lesson_progress WHERE user_id = ?`, [userId]);
  return Object.fromEntries(rows.map((r) => [r.lesson_id, { status: r.status, steps: parseJson<string[]>(r.steps_json, []), updatedAt: Number(r.updated_at) }]));
}

export async function dashboard(db: Db, userId: string) {
  const [progress, mastery, queue, userRow] = await Promise.all([
    lessonProgressMap(db, userId), masteryMap(db, userId), reviewQueue(db, userId),
    db.get<{ diagnostic_json: string | null; onboarded: number }>(`SELECT diagnostic_json, onboarded FROM users WHERE id = ?`, [userId]),
  ]);
  const projectRows = await db.all<{ project_id: string; status: string; completed_json: string; updated_at: number }>(`SELECT project_id, status, completed_json, updated_at FROM projects WHERE user_id = ? ORDER BY updated_at DESC`, [userId]);
  const mistakes = await db.all<{ mistake_key: string; concept_id: string | null; count: number; last_seen_at: number }>(`SELECT mistake_key, concept_id, count, last_seen_at FROM mistakes WHERE user_id = ? ORDER BY count DESC, last_seen_at DESC LIMIT 5`, [userId]);
  const activity = await db.all<{ type: string; summary: string; ref: string | null; created_at: number }>(`SELECT type, summary, ref, created_at FROM activity WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`, [userId]);
  const days = await db.all<{ created_at: number }>(`SELECT created_at FROM activity WHERE user_id = ? AND created_at > ? ORDER BY created_at DESC`, [userId, now() - 90 * DAY]);
  const passed = await db.get<{ n: number }>(`SELECT COUNT(DISTINCT item_id) AS n FROM attempts WHERE user_id = ? AND passed = 1 AND kind IN ('exercise','drill','review','milestone')`, [userId]);

  const daySet = new Set(days.map((d) => dayKey(Number(d.created_at))));
  let streak = 0;
  for (let t = now(); ; t -= DAY) {
    if (daySet.has(dayKey(t))) streak++;
    else if (streak === 0 && t === now()) continue; // today not yet active: count from yesterday
    else break;
    if (streak > 365) break;
  }
  const diag = parseJson<{ recommendedLesson?: string } | null>(userRow?.diagnostic_json, null);
  const dueReviews = queue.filter((q) => q.due);
  const inProgress = lessons.find((l) => progress[l.id]?.status === "in_progress");
  const recommendedStart = diag?.recommendedLesson ? lessons.findIndex((l) => l.id === diag.recommendedLesson) : 0;
  const nextNew = lessons.find((l, i) => i >= Math.max(0, recommendedStart) && progress[l.id]?.status !== "completed") ?? lessons.find((l) => progress[l.id]?.status !== "completed");
  const unlockedProject = projects.find((p) => {
    const st = projectRows.find((r) => r.project_id === p.id);
    return st?.status !== "completed" && p.prerequisites.every((l) => progress[l]?.status === "completed");
  });
  const current = projectRows.find((r) => r.status === "in_progress");

  let next: { type: string; id: string; title: string; reason: string };
  if (dueReviews.length >= 3) next = { type: "review", id: "review", title: `${dueReviews.length} reviews due`, reason: "Reviewing now locks in what you learned before it fades." };
  else if (inProgress) next = { type: "lesson", id: inProgress.id, title: inProgress.title, reason: "Pick up where you left off." };
  else if (current && getProject(current.project_id)) next = { type: "project", id: current.project_id, title: getProject(current.project_id)!.title, reason: "Continue your project." };
  else if (unlockedProject && !projectRows.some((r) => r.project_id === unlockedProject.id)) next = { type: "project", id: unlockedProject.id, title: unlockedProject.title, reason: "You've learned enough to build this. Projects are where it sticks." };
  else if (dueReviews.length) next = { type: "review", id: "review", title: `${dueReviews.length} review${dueReviews.length > 1 ? "s" : ""} due`, reason: "A quick review keeps concepts fresh." };
  else if (nextNew) next = { type: "lesson", id: nextNew.id, title: nextNew.title, reason: diag?.recommendedLesson === nextNew.id ? "Recommended by your diagnostic." : "Next up in your path." };
  else next = { type: "review", id: "review", title: "Keep practising", reason: "You've finished every lesson. Keep your skills sharp with reviews and the debugging gym." };

  const weaknesses = mastery.filter((m) => m.needsReview).map((m) => ({ conceptId: m.conceptId, title: m.title, reason: "Recent struggles or a revealed solution" }));
  return {
    next,
    streakDays: streak,
    stats: {
      lessonsCompleted: Object.values(progress).filter((p) => p.status === "completed").length, totalLessons: lessons.length,
      itemsPassed: Number(passed?.n ?? 0),
      projectsCompleted: projectRows.filter((r) => r.status === "completed").length, totalProjects: projects.length,
      conceptsProficient: mastery.filter((m) => m.level >= 4).length, totalConcepts: concepts.length,
    },
    dueReviews: dueReviews.length,
    stages: stages.map((s) => ({ id: s.id, title: s.title, concepts: mastery.filter((m) => m.stage === s.id).map((m) => ({ id: m.conceptId, title: m.title, level: m.level, needsReview: m.needsReview })) })),
    weaknesses,
    mistakes: mistakes.map((m) => ({ errorType: m.mistake_key.split(":")[0], conceptId: m.concept_id, conceptTitle: m.concept_id ? getConcept(m.concept_id)?.title ?? null : null, count: Number(m.count) })),
    activity: activity.map((a) => ({ type: a.type, summary: a.summary, ref: a.ref, at: Number(a.created_at) })),
    diagnostic: diag,
  };
}

// ---------- reset ----------
export const PROGRESS_TABLES = ["lesson_progress", "attempts", "hint_usage", "code_saves", "projects", "mastery", "review_items", "mistakes", "activity", "tutor_messages"];
export async function resetProgress(db: Db, userId: string) {
  await db.tx(async (t) => {
    for (const table of PROGRESS_TABLES) await t.run(`DELETE FROM ${table} WHERE user_id = ?`, [userId]);
    await t.run(`UPDATE users SET diagnostic_json = NULL, onboarded = 0, updated_at = ? WHERE id = ?`, [now(), userId]);
  });
}
