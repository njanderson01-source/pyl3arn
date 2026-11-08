/**
 * Pure learner engine: every rule about progress, hints, mastery, review and recommendations.
 * Functions take a (draft) LearnerState plus the curriculum Catalog and mutate the draft in place;
 * the repository clones before calling and persists afterwards. No I/O, no React: unit-testable.
 */
import type { Catalog, CatalogItem } from "./catalog";
import type { Attempt, LearnerState, ProjectState, ReviewEntry, Settings, TutorMessage } from "./types";
import { emptyState } from "./types";
import { computeMastery, nextInterval, type AttemptEvidence } from "./mastery";

export const DAY = 24 * 60 * 60 * 1000;
export const LESSON_STEPS = ["objective", "why", "explanation", "syntax", "example", "reverse", "prediction", "experiment", "exercise", "drill", "explain", "check"] as const;
export type LessonStep = (typeof LESSON_STEPS)[number];

export const REPORTABLE_ERRORS = new Set([
  "SyntaxError", "IndentationError", "TabError", "NameError", "TypeError", "IndexError", "KeyError", "ValueError",
  "AttributeError", "ZeroDivisionError", "FileNotFoundError", "ImportError", "ModuleNotFoundError", "RecursionError",
  "UnboundLocalError", "AssertionError", "StopIteration", "OverflowError", "RuntimeError", "JSONDecodeError",
  "ConnectionError", "HTTPError", "RateLimitError", "APIError", "OutputLimitExceeded", "Timeout", "EOFError", "UnicodeDecodeError",
  "SystemExit", "WrongCondition", "WrongLoop", "WrongReturn", "WrongAssumption", "IncorrectDataHandling", "TestFailure",
]);
export const normaliseError = (e?: string | null) => (e ? (REPORTABLE_ERRORS.has(e) ? e : "Other") : null);

export class EngineError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

const now = () => Date.now();
let seq = 0;
const newId = () => `${now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const lessonOf = (cat: Catalog, id: string) => cat.lessons.find((l) => l.id === id);
const conceptOf = (cat: Catalog, id: string) => cat.concepts.find((c) => c.id === id);
const projectOf = (cat: Catalog, id: string) => cat.projects.find((p) => p.id === id);

// ---------- activity ----------
export function logActivity(s: LearnerState, type: string, summary: string, ref?: string | null) {
  s.activity.unshift({ type, summary: summary.slice(0, 300), ref: ref ?? null, at: now() });
  if (s.activity.length > 300) s.activity.length = 300;
}

// ---------- lessons ----------
export function touchLesson(s: LearnerState, cat: Catalog, lessonId: string, step?: string) {
  const lesson = lessonOf(cat, lessonId);
  if (!lesson) throw new EngineError("not_found", "Unknown lesson.");
  if (step && !(LESSON_STEPS as readonly string[]).includes(step)) throw new EngineError("invalid", "Unknown step.");
  const t = now();
  const lp = s.lessons[lessonId];
  if (!lp) {
    s.lessons[lessonId] = { status: "in_progress", steps: step ? [step] : [], startedAt: t, updatedAt: t, completedAt: null };
    logActivity(s, "lesson_started", `Started “${lesson.title}”`, lessonId);
    recomputeMastery(s, cat, lesson.concepts);
    return;
  }
  if (step && !lp.steps.includes(step)) lp.steps.push(step);
  lp.updatedAt = t;
}

function maybeCompleteLesson(s: LearnerState, cat: Catalog, lessonId: string) {
  const lesson = lessonOf(cat, lessonId);
  if (!lesson) return false;
  if (s.lessons[lessonId]?.status === "completed") return false;
  const ex = s.attempts.some((a) => a.itemId === lesson.exerciseId && a.passed);
  const ck = s.attempts.some((a) => a.itemId === `check:${lessonId}` && a.passed);
  if (!ex || !ck) return false;
  if (!s.lessons[lessonId]) touchLesson(s, cat, lessonId);
  const lp = s.lessons[lessonId];
  lp.status = "completed"; lp.completedAt = now(); lp.updatedAt = now();
  logActivity(s, "lesson_completed", `Completed “${lesson.title}”`, lessonId);
  return true;
}

// ---------- hints ----------
export const hintLevel = (s: LearnerState, itemId: string) => s.hints[itemId]?.level ?? 0;
export const attemptCount = (s: LearnerState, itemId: string) => s.attempts.filter((a) => a.itemId === itemId).length;

/** Progressive gating: hint n needs hint n-1; the solution (level 4) needs all 3 hints and at least one attempt. */
export function canUnlock(s: LearnerState, itemId: string, level: number): { ok: true } | { ok: false; code: string; message: string } {
  const current = hintLevel(s, itemId);
  if (level <= current) return { ok: true };
  if (level !== current + 1) return { ok: false, code: "hint_order", message: "Hints unlock one at a time." };
  if (level === 4 && attemptCount(s, itemId) < 1) return { ok: false, code: "attempt_first", message: "Try running the tests at least once before revealing the solution." };
  return { ok: true };
}

export function unlockHint(s: LearnerState, cat: Catalog, itemId: string, level: number) {
  const item = cat.items[itemId];
  if (!item) throw new EngineError("not_found", "Unknown item.");
  if (!Number.isInteger(level) || level < 1 || level > 4) throw new EngineError("invalid", "Unknown hint level.");
  const gate = canUnlock(s, itemId, level);
  if (!gate.ok) throw new EngineError(gate.code, gate.message);
  if (level <= hintLevel(s, itemId)) return hintLevel(s, itemId);
  s.hints[itemId] = { level, revealedAt: level === 4 ? now() : null };
  if (level === 4) {
    for (const c of item.concepts) scheduleReview(s, cat, c, "solution", now() + DAY, itemId);
    recomputeMastery(s, cat, item.concepts);
  }
  return level;
}

// ---------- mistakes ----------
export function recordMistake(s: LearnerState, cat: Catalog, errorType: string, conceptIds: string[], example?: string) {
  const keys = conceptIds.length ? conceptIds : ["general"];
  for (const c of keys) {
    const key = `${errorType}:${c}`;
    const m = s.mistakes[key] ?? { errorType, conceptId: c === "general" ? null : c, count: 0, example: "", lastSeenAt: 0 };
    m.count += 1; m.example = (example ?? "").slice(0, 300); m.lastSeenAt = now();
    s.mistakes[key] = m;
    if (c !== "general" && m.count === 3) scheduleReview(s, cat, c, "mistake", now());
  }
}

/** A runtime error seen while experimenting (not a graded attempt). */
export function recordRunError(s: LearnerState, cat: Catalog, errorType: string, concepts: string[]) {
  const e = normaliseError(errorType);
  if (!e || e === "Other") return;
  recordMistake(s, cat, e, concepts.filter((c) => conceptOf(cat, c)));
}

// ---------- review ----------
export function scheduleReview(s: LearnerState, cat: Catalog, conceptId: string, reason: ReviewEntry["reason"], dueAt: number, itemId?: string) {
  if (!conceptOf(cat, conceptId)) return;
  const t = now();
  const existing = s.review[conceptId];
  if (!existing) {
    s.review[conceptId] = { reason, dueAt, intervalDays: 1, streak: 0, lastItemId: itemId ?? null, createdAt: t, updatedAt: t };
  } else if (reason !== "spaced") {
    // Struggle signals pull the review earlier and reset the streak.
    Object.assign(existing, { reason, dueAt: Math.min(existing.dueAt, dueAt), streak: 0, intervalDays: 1, updatedAt: t });
  }
}

function onReviewAttempt(s: LearnerState, conceptId: string, itemId: string, passed: boolean, clean: boolean) {
  const r = s.review[conceptId];
  const t = now();
  if (!r) {
    if (passed) s.review[conceptId] = { reason: "spaced", dueAt: t + 3 * DAY, intervalDays: 3, streak: 1, lastItemId: itemId, createdAt: t, updatedAt: t };
    return;
  }
  r.lastItemId = itemId;
  r.updatedAt = t;
  if (passed && clean) {
    r.streak += 1;
    r.intervalDays = nextInterval(r.streak);
    r.dueAt = t + r.intervalDays * DAY;
    r.reason = "spaced";
  } else if (!passed) {
    r.streak = 0; r.intervalDays = 1; r.dueAt = t + 10 * 60 * 1000;
  }
}

/**
 * Picks which review problem to show for a concept. Concepts can have several review problems;
 * we rotate so the learner sees a different problem than last time (varied practice, tests transfer).
 */
export function pickReviewItem(s: LearnerState, cat: Catalog, conceptId: string): string | null {
  const options = cat.reviewItems.filter((r) => r.concept === conceptId);
  if (!options.length) return null;
  const last = s.review[conceptId]?.lastItemId;
  const lastSeen = (id: string) => Math.max(0, ...s.attempts.filter((a) => a.itemId === id).map((a) => a.at));
  const ranked = [...options].sort((a, b) => lastSeen(a.id) - lastSeen(b.id));
  return (ranked.find((o) => o.id !== last) ?? ranked[0]).id;
}

export function reviewQueue(s: LearnerState, cat: Catalog) {
  const t = now();
  return Object.entries(s.review)
    .filter(([c]) => conceptOf(cat, c))
    .sort((a, b) => a[1].dueAt - b[1].dueAt)
    .map(([conceptId, r]) => ({
      conceptId, conceptTitle: conceptOf(cat, conceptId)!.title, reason: r.reason, dueAt: r.dueAt, due: r.dueAt <= t,
      streak: r.streak, intervalDays: r.intervalDays, itemId: pickReviewItem(s, cat, conceptId),
    }));
}

// ---------- mastery ----------
export function recomputeMastery(s: LearnerState, cat: Catalog, conceptIds: string[]) {
  const changes: { conceptId: string; from: number; to: number }[] = [];
  for (const conceptId of new Set(conceptIds)) {
    if (!conceptOf(cat, conceptId)) continue;
    const evidence: AttemptEvidence[] = s.attempts.filter((a) => a.concepts.includes(conceptId)).map((a) => ({
      itemId: a.itemId, kind: a.kind, passed: a.passed, hintsUsed: a.hintsUsed, solutionViewed: a.solutionViewed, createdAt: a.at,
    }));
    const reveals = Object.entries(s.hints)
      .filter(([id, h]) => h.level >= 4 && h.revealedAt !== null && cat.items[id]?.concepts.includes(conceptId))
      .map(([, h]) => h.revealedAt as number);
    const lessonStarted = cat.lessons.some((l) => l.concepts.includes(conceptId) && !!s.lessons[l.id]);
    const res = computeMastery({ lessonStarted, attempts: evidence, reveals, now: now() });
    const from = s.mastery[conceptId]?.level ?? 0;
    s.mastery[conceptId] = { level: res.level, needsReview: res.needsReview, evidence: res.evidence, updatedAt: now() };
    if (from !== res.level) changes.push({ conceptId, from, to: res.level });
    if (res.level >= 4 && from < 4) scheduleReview(s, cat, conceptId, "spaced", now() + DAY);
  }
  return changes;
}

export function masteryList(s: LearnerState, cat: Catalog) {
  return cat.concepts.map((c) => {
    const m = s.mastery[c.id];
    return { conceptId: c.id, title: c.title, stage: c.stage, level: m?.level ?? 0, needsReview: m?.needsReview ?? false, evidence: (m?.evidence ?? {}) as Record<string, unknown> };
  });
}

// ---------- projects ----------
export type ProjectView = Omit<ProjectState, "status"> & { status: "not_started" | "in_progress" | "completed" };
export function projectState(s: LearnerState, projectId: string): ProjectView {
  return s.projects[projectId] ?? { status: "not_started", completed: [], decisions: {}, reflections: {}, startedAt: 0, updatedAt: 0, completedAt: null };
}

function ensureProject(s: LearnerState, cat: Catalog, projectId: string) {
  if (!s.projects[projectId]) {
    const t = now();
    s.projects[projectId] = { status: "in_progress", completed: [], decisions: {}, reflections: {}, startedAt: t, updatedAt: t, completedAt: null };
    logActivity(s, "project_started", `Started project “${projectOf(cat, projectId)!.title}”`, projectId);
  }
  return s.projects[projectId];
}

export function chooseDecision(s: LearnerState, cat: Catalog, projectId: string, milestoneId: string, optionId: string, validOptions: string[]) {
  const p = projectOf(cat, projectId);
  const m = p?.milestones.find((x) => x.id === milestoneId);
  if (!p || !m || !m.decisionId) throw new EngineError("not_found", "Unknown milestone.");
  if (!validOptions.includes(optionId)) throw new EngineError("invalid", "Unknown option.");
  if (projectState(s, projectId).completed.includes(milestoneId)) throw new EngineError("locked", "This milestone is complete; its decision is locked in.");
  const st = ensureProject(s, cat, projectId);
  st.decisions[m.decisionId] = optionId;
  st.updatedAt = now();
}

export function saveReflection(s: LearnerState, cat: Catalog, projectId: string, key: string, text: string) {
  const p = projectOf(cat, projectId);
  if (!p) throw new EngineError("not_found", "Unknown project.");
  if (key !== "final" && !p.milestones.some((m) => m.id === key)) throw new EngineError("invalid", "Unknown reflection.");
  const st = ensureProject(s, cat, projectId);
  st.reflections[key] = text.slice(0, 5000);
  st.updatedAt = now();
}

// ---------- attempts ----------
export interface AttemptInput { itemId: string; code: string; results: { id: string; passed: boolean }[]; errorType?: string | null }
export interface AttemptResult {
  passed: boolean; testsPassed: number; testsTotal: number; hintsUsed: number; solutionViewed: boolean;
  masteryChanges: { conceptId: string; from: number; to: number }[]; lessonCompleted: boolean; projectCompleted: boolean; events: string[];
}

const MAX_ATTEMPTS = 4000;
const CODE_KEEP_PER_ITEM = 5;

export function recordAttempt(s: LearnerState, cat: Catalog, input: AttemptInput): AttemptResult {
  const item: CatalogItem | undefined = cat.items[input.itemId];
  if (!item) throw new EngineError("not_found", "Unknown exercise.");
  const expected = new Set(item.testIds);
  const given = new Map(input.results.map((r) => [r.id, !!r.passed]));
  if (given.size !== expected.size || [...expected].some((id) => !given.has(id))) {
    throw new EngineError("bad_results", "Test results don't match this exercise. Reload the page and run the tests again.");
  }
  if (item.kind === "milestone") {
    const p = projectOf(cat, item.projectId!)!;
    const idx = p.milestones.findIndex((m) => m.id === item.id);
    const st = projectState(s, p.id);
    if (idx > 0 && !st.completed.includes(p.milestones[idx - 1].id)) throw new EngineError("locked", "Finish the previous milestone first.");
    if (item.decisionId && !st.decisions[item.decisionId]) throw new EngineError("decision_required", "Make this milestone's design decision first.");
    ensureProject(s, cat, p.id);
  }
  const passed = [...given.values()].every(Boolean);
  const testsPassed = [...given.values()].filter(Boolean).length;
  const level = hintLevel(s, item.id);
  const hintsUsed = Math.min(level, 3);
  const solutionViewed = level >= 4;
  const errorType = passed ? null : normaliseError(input.errorType) ?? "TestFailure";
  const t = now();
  const firstPass = passed && !s.attempts.some((a) => a.itemId === item.id && a.passed);
  const attempt: Attempt = {
    id: newId(), kind: item.kind, itemId: item.id, lessonId: item.lessonId, projectId: item.projectId, concepts: item.concepts,
    passed, testsPassed, testsTotal: expected.size, results: [...given].map(([id, p]) => ({ id, passed: p })),
    code: input.code.slice(0, 100_000), errorType, hintsUsed, solutionViewed, at: t,
  };
  s.attempts.push(attempt);
  // Keep storage bounded: only the most recent few attempts per item keep their code.
  const same = s.attempts.filter((a) => a.itemId === item.id && a.code !== null);
  for (const old of same.slice(0, Math.max(0, same.length - CODE_KEEP_PER_ITEM))) old.code = null;
  if (s.attempts.length > MAX_ATTEMPTS) s.attempts.splice(0, s.attempts.length - MAX_ATTEMPTS);

  const events: string[] = [];
  if (!passed) {
    if (errorType && errorType !== "TestFailure") recordMistake(s, cat, errorType, item.concepts, input.code.split("\n")[0]);
    const fails = s.attempts.filter((a) => a.itemId === item.id && !a.passed).length;
    if (fails === 3) {
      for (const c of item.concepts) scheduleReview(s, cat, c, "struggled", t, item.id);
      events.push("review_scheduled");
    }
  }
  if (item.kind === "review") {
    const concept = cat.reviewItems.find((r) => r.id === item.id)!.concept;
    onReviewAttempt(s, concept, item.id, passed, !solutionViewed && hintsUsed <= 1);
    if (passed) logActivity(s, "review_passed", `Reviewed ${conceptOf(cat, concept)?.title ?? concept}`, item.id);
  }
  if (firstPass && item.kind !== "review") logActivity(s, `${item.kind}_passed`, `Passed “${item.title}”`, item.id);
  let projectCompleted = false;
  if (passed && item.kind === "milestone") {
    const p = projectOf(cat, item.projectId!)!;
    const st = s.projects[p.id];
    if (!st.completed.includes(item.id)) {
      st.completed.push(item.id);
      projectCompleted = p.milestones.every((m) => st.completed.includes(m.id));
      st.status = projectCompleted ? "completed" : "in_progress";
      st.completedAt = projectCompleted ? t : null;
      st.updatedAt = t;
      if (projectCompleted) logActivity(s, "project_completed", `Completed project “${p.title}”`, p.id);
    }
  }
  let lessonCompleted = false;
  if (item.lessonId) {
    touchLesson(s, cat, item.lessonId, item.kind === "exercise" ? "exercise" : "drill");
    if (passed) lessonCompleted = maybeCompleteLesson(s, cat, item.lessonId);
  }
  const masteryChanges = recomputeMastery(s, cat, item.concepts);
  return { passed, testsPassed, testsTotal: expected.size, hintsUsed, solutionViewed, masteryChanges, lessonCompleted, projectCompleted, events };
}

// ---------- mastery check ----------
export const checkPassMark = (n: number) => Math.max(n - 1, Math.ceil(n * 0.8));

export function recordMasteryCheck(s: LearnerState, cat: Catalog, lessonId: string, results: { id: string; correct: boolean }[]) {
  const lesson = lessonOf(cat, lessonId);
  if (!lesson) throw new EngineError("not_found", "Unknown lesson.");
  if (results.length !== lesson.checkSize) throw new EngineError("invalid", "Answer every question first.");
  const correct = results.filter((r) => r.correct).length;
  const needed = checkPassMark(results.length);
  const passed = correct >= needed;
  s.attempts.push({
    id: newId(), kind: "check", itemId: `check:${lessonId}`, lessonId, projectId: null, concepts: lesson.concepts, passed,
    testsPassed: correct, testsTotal: results.length, results: results.map((r) => ({ id: r.id, passed: r.correct })),
    code: null, errorType: null, hintsUsed: 0, solutionViewed: false, at: now(),
  });
  touchLesson(s, cat, lessonId, "check");
  const lessonCompleted = passed ? maybeCompleteLesson(s, cat, lessonId) : false;
  const masteryChanges = recomputeMastery(s, cat, lesson.concepts);
  return { passed, correct, total: results.length, needed, lessonCompleted, masteryChanges };
}

// ---------- diagnostic ----------
export function recordDiagnostic(s: LearnerState, cat: Catalog, results: { correct: boolean; lesson: string }[]) {
  const wrong = new Set(results.filter((r) => !r.correct).map((r) => r.lesson));
  const recommended = cat.lessons.find((l) => wrong.has(l.id)) ?? cat.lessons.find((l) => l.stage === "data") ?? cat.lessons[0];
  s.diagnostic = { takenAt: now(), score: results.filter((r) => r.correct).length, total: results.length, recommendedLesson: recommended.id };
  logActivity(s, "diagnostic", `Diagnostic: ${s.diagnostic.score}/${s.diagnostic.total}`, recommended.id);
  return s.diagnostic;
}

// ---------- code, settings, tutor ----------
export function saveCode(s: LearnerState, key: string, code: string, stdin: string) {
  if (!/^[a-z]+:[a-z0-9:-]{1,120}$/.test(key)) throw new EngineError("invalid", "Invalid code key.");
  s.code[key] = { code: code.slice(0, 100_000), stdin: stdin.slice(0, 10_000), at: now() };
}
export function setSettings(s: LearnerState, patch: Partial<Settings>) { s.settings = { ...s.settings, ...patch }; }
export function setOnboarded(s: LearnerState) { s.onboarded = true; }
export function appendTutor(s: LearnerState, key: string, msgs: Omit<TutorMessage, "at">[]) {
  const list = s.tutor[key] ?? [];
  for (const m of msgs) list.push({ ...m, content: m.content.slice(0, 8000), at: now() });
  s.tutor[key] = list.slice(-40);
  const keys = Object.keys(s.tutor);
  if (keys.length > 60) {
    const oldest = keys.sort((a, b) => (s.tutor[a].at(-1)?.at ?? 0) - (s.tutor[b].at(-1)?.at ?? 0)).slice(0, keys.length - 60);
    for (const k of oldest) delete s.tutor[k];
  }
}

/** Clears all learning progress but keeps settings. */
export function resetProgress(s: LearnerState) {
  const fresh = emptyState();
  Object.assign(s, fresh, { settings: s.settings, createdAt: s.createdAt });
  delete s.terms; // AI Terms practice is progress too
}

// ---------- dashboard ----------
export type NextAction = { type: "lesson" | "project" | "review"; id: string; title: string; reason: string };

export function dashboard(s: LearnerState, cat: Catalog) {
  const queue = reviewQueue(s, cat);
  const mastery = masteryList(s, cat);
  const due = queue.filter((q) => q.due);
  const progress = s.lessons;
  const inProgressLessons = cat.lessons.filter((l) => progress[l.id]?.status === "in_progress")
    .sort((a, b) => progress[b.id].updatedAt - progress[a.id].updatedAt);
  const current = inProgressLessons[0];
  const diag = s.diagnostic;
  const startIdx = diag ? Math.max(0, cat.lessons.findIndex((l) => l.id === diag.recommendedLesson)) : 0;
  const nextNew = cat.lessons.find((l, i) => i >= startIdx && !progress[l.id]) ?? cat.lessons.find((l) => progress[l.id]?.status !== "completed");
  const activeProjects = cat.projects.filter((p) => s.projects[p.id]?.status === "in_progress")
    .map((p) => ({ id: p.id, title: p.title, done: s.projects[p.id].completed.length, total: p.milestones.length, updatedAt: s.projects[p.id].updatedAt }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const readyProject = cat.projects.find((p) => !s.projects[p.id] && p.prerequisites.every((l) => progress[l]?.status === "completed"));

  let next: NextAction;
  if (due.length >= 3) next = { type: "review", id: "review", title: `${due.length} reviews due`, reason: "Reviewing now locks in what you learned before it fades." };
  else if (current) next = { type: "lesson", id: current.id, title: current.title, reason: "Pick up where you left off." };
  else if (activeProjects[0]) next = { type: "project", id: activeProjects[0].id, title: activeProjects[0].title, reason: "Continue your project." };
  else if (readyProject) next = { type: "project", id: readyProject.id, title: readyProject.title, reason: "You've learned enough to build this. Projects are where it sticks." };
  else if (due.length) next = { type: "review", id: "review", title: `${due.length} review${due.length > 1 ? "s" : ""} due`, reason: "A quick review keeps concepts fresh." };
  else if (nextNew) next = { type: "lesson", id: nextNew.id, title: nextNew.title, reason: diag?.recommendedLesson === nextNew.id ? "Recommended by your diagnostic." : Object.keys(progress).length ? "Next up in your path." : "Start here: your first lesson." };
  else next = { type: "review", id: "review", title: "Keep practising", reason: "You've finished every lesson. Keep your skills sharp with reviews and the debugging gym." };

  const passedIds = new Set(s.attempts.filter((a) => a.passed).map((a) => a.itemId));
  const exercises = cat.lessons.map((l) => l.exerciseId);
  const drills = cat.lessons.map((l) => l.drillId);
  const attemptedExercises = new Set(s.attempts.filter((a) => a.kind === "exercise").map((a) => a.itemId));
  const mistakes = Object.values(s.mistakes).sort((a, b) => b.count - a.count || b.lastSeenAt - a.lastSeenAt).slice(0, 5);
  return {
    next,
    currentLesson: current ? { id: current.id, title: current.title, stepsDone: progress[current.id].steps.length, stepsTotal: LESSON_STEPS.length } : null,
    counts: {
      lessonsCompleted: cat.lessons.filter((l) => progress[l.id]?.status === "completed").length, totalLessons: cat.lessons.length,
      exercisesPassed: exercises.filter((id) => passedIds.has(id)).length, exercisesAttempted: attemptedExercises.size, totalExercises: exercises.length,
      drillsPassed: drills.filter((id) => passedIds.has(id)).length, totalDrills: drills.length,
      projectsCompleted: cat.projects.filter((p) => s.projects[p.id]?.status === "completed").length, totalProjects: cat.projects.length,
      conceptsProficient: mastery.filter((m) => m.level >= 4).length, totalConcepts: cat.concepts.length,
    },
    dueReviews: due.length,
    needsReview: mastery.filter((m) => m.needsReview || queue.some((q) => q.due && q.conceptId === m.conceptId))
      .map((m) => ({ conceptId: m.conceptId, title: m.title, level: m.level })),
    activeProjects,
    stages: cat.stages.map((st) => ({ id: st.id, title: st.title, concepts: mastery.filter((m) => m.stage === st.id).map((m) => ({ id: m.conceptId, title: m.title, level: m.level, needsReview: m.needsReview })) })),
    mistakes: mistakes.map((m) => ({ errorType: m.errorType, conceptId: m.conceptId, conceptTitle: m.conceptId ? conceptOf(cat, m.conceptId)?.title ?? null : null, count: m.count })),
    activity: s.activity.slice(0, 10),
    diagnostic: diag,
    isNew: Object.keys(progress).length === 0 && s.attempts.length === 0,
  };
}
export type Dashboard = ReturnType<typeof dashboard>;

/** Compact learner summary sent with tutor requests (the server has no learner records any more). */
export function tutorLearnerContext(s: LearnerState, cat: Catalog, itemId: string | undefined, lessonId: string | undefined) {
  const item = itemId ? cat.items[itemId] : undefined;
  const lesson = lessonOf(cat, lessonId ?? item?.lessonId ?? "");
  const conceptIds = [...new Set([...(item?.concepts ?? []), ...(lesson?.concepts ?? [])])].slice(0, 8);
  const attempts = item ? s.attempts.filter((a) => a.itemId === item.id).slice(-3).reverse() : [];
  return {
    mastery: conceptIds.map((c) => ({ conceptId: c, level: s.mastery[c]?.level ?? 0, needsReview: s.mastery[c]?.needsReview ?? false })),
    attempts: attempts.map((a) => ({ passed: a.passed, testsPassed: a.testsPassed, testsTotal: a.testsTotal, errorType: a.errorType, failing: a.results.filter((r) => !r.passed).map((r) => r.id).slice(0, 10) })),
    hintsUnlocked: item ? Math.min(hintLevel(s, item.id), 3) : 0,
    solutionUnlocked: item ? hintLevel(s, item.id) >= 4 : false,
    mistakes: Object.values(s.mistakes).sort((a, b) => b.count - a.count).slice(0, 4).map((m) => ({ errorType: m.errorType, conceptId: m.conceptId, count: m.count })),
    lessonsCompleted: cat.lessons.filter((l) => s.lessons[l.id]?.status === "completed").length,
  };
}
export type TutorLearnerContext = ReturnType<typeof tutorLearnerContext>;
