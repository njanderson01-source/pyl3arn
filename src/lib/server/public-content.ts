import "server-only";
import { lessons, projects, reviewItems, diagnostic, stages, concepts, getLesson, getProject, allDrills } from "@content/index";
import type { Lesson, Project, Drill, ReviewItem, Exercise } from "@content/schema";

/**
 * The client never receives hints, solutions or answer keys. Hidden test code is sent because tests run in the
 * learner's browser sandbox; that is an accepted trade-off documented in the README.
 */
const exercise = (e: Exercise) => ({ id: e.id, title: e.title, instructions: e.instructions, starter: e.starter, stdin: e.stdin, files: e.files, tests: e.tests, concepts: e.concepts });
const drill = (d: Drill) => ({
  id: d.id, title: d.title, errorType: d.errorType, scenario: d.scenario, buggyCode: d.buggyCode, stdin: d.stdin, files: d.files, tests: d.tests,
  what: d.what, why: d.why, where: d.where, diagnose: d.diagnose, fix: d.fix, prevent: d.prevent, concepts: d.concepts,
});

export function publicLesson(l: Lesson) {
  return {
    id: l.id, stage: l.stage, order: l.order, title: l.title, summary: l.summary, minutes: l.minutes, concepts: l.concepts, prerequisites: l.prerequisites,
    objective: l.objective, whyItMatters: l.whyItMatters, explanation: l.explanation, syntax: l.syntax, example: l.example,
    reverseEngineering: l.reverseEngineering, prediction: l.prediction, experiment: l.experiment,
    exercise: exercise(l.exercise), drill: drill(l.drill), explainBack: l.explainBack,
    masteryCheck: l.masteryCheck.map((q) => ({ id: q.id, prompt: q.prompt, code: q.code, choices: q.choices, concept: q.concept })),
  };
}
export type PublicLesson = ReturnType<typeof publicLesson>;

export function publicProject(p: Project) {
  return {
    id: p.id, order: p.order, title: p.title, summary: p.summary, brief: p.brief, concepts: p.concepts, prerequisites: p.prerequisites, reflection: p.reflection,
    milestones: p.milestones.map((m) => ({ id: m.id, title: m.title, instructions: m.instructions, starter: m.starter, stdin: m.stdin, files: m.files, decision: m.decision, tests: m.tests })),
  };
}
export type PublicProject = ReturnType<typeof publicProject>;

export const publicReviewItem = (r: ReviewItem) => ({ ...exercise(r), concept: r.concept });
export type PublicReviewItem = ReturnType<typeof publicReviewItem>;
export type PublicDrill = ReturnType<typeof drill>;

export function lessonSummaries() {
  return lessons.map((l) => ({ id: l.id, stage: l.stage, title: l.title, summary: l.summary, minutes: l.minutes, concepts: l.concepts, prerequisites: l.prerequisites }));
}
export function projectSummaries() {
  return projects.map((p) => ({ id: p.id, title: p.title, summary: p.summary, concepts: p.concepts, prerequisites: p.prerequisites, milestones: p.milestones.length }));
}
export const publicDiagnostic = () => diagnostic.map((q) => ({ id: q.id, prompt: q.prompt, code: q.code, choices: q.choices }));
export const curriculum = () => ({ stages, concepts });
export const getPublicLesson = (id: string) => { const l = getLesson(id); return l ? publicLesson(l) : null; };
export const getPublicProject = (id: string) => { const p = getProject(id); return p ? publicProject(p) : null; };
export const getPublicReviewItem = (id: string) => { const r = reviewItems.find((x) => x.id === id); return r ? publicReviewItem(r) : null; };
export const publicDrills = () => allDrills.map((d) => ({ ...drill(d), lessonId: lessons.find((l) => l.drill.id === d.id)?.id ?? null }));
