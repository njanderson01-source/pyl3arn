// Aggregates and validates all curriculum content. Editing content never requires touching UI code.
import { z } from "zod";
import {
  ConceptSchema, DrillSchema, LessonSchema, ProjectSchema, ReviewItemSchema, StageSchema, DiagnosticSchema,
  type Lesson, type Drill, type Project, type ReviewItem,
} from "./schema";
import { stages as rawStages, concepts as rawConcepts } from "./curriculum";
import { lessons as rawLessons } from "./lessons";
import { extraDrills as rawExtraDrills } from "./drills";
import { projects as rawProjects } from "./projects";
import { reviewItems as rawReview } from "./review";
import { diagnostic as rawDiagnostic } from "./diagnostic";

export const stages = z.array(StageSchema).parse(rawStages).sort((a, b) => a.order - b.order);
export const concepts = z.array(ConceptSchema).parse(rawConcepts);
export const lessons: Lesson[] = z.array(LessonSchema).parse(rawLessons).sort((a, b) =>
  stages.findIndex((s) => s.id === a.stage) - stages.findIndex((s) => s.id === b.stage) || a.order - b.order);
export const extraDrills: Drill[] = z.array(DrillSchema).parse(rawExtraDrills);
export const projects: Project[] = z.array(ProjectSchema).parse(rawProjects).sort((a, b) => a.order - b.order);
export const reviewItems: ReviewItem[] = z.array(ReviewItemSchema).parse(rawReview);
export const diagnostic = DiagnosticSchema.parse(rawDiagnostic);

export const allDrills: Drill[] = [...lessons.map((l) => l.drill), ...extraDrills];

export function getLesson(id: string) { return lessons.find((l) => l.id === id); }
export function getProject(id: string) { return projects.find((p) => p.id === id); }
export function getConcept(id: string) { return concepts.find((c) => c.id === id); }
export function getDrill(id: string) { return allDrills.find((d) => d.id === id); }

export type ItemKind = "exercise" | "drill" | "milestone" | "review";
export interface GradableItem {
  kind: ItemKind;
  id: string;
  title: string;
  concepts: string[];
  testIds: string[];
  hints: [string, string, string];
  solution: { code: string; explanation: string };
  altSolutions?: Record<string, { code: string; explanation: string }>;
  lessonId?: string;
  projectId?: string;
  decisionId?: string;
}

/** Every item that can be graded, keyed by id (ids are globally unique; enforced by tests). */
export const gradableItems: Map<string, GradableItem> = (() => {
  const m = new Map<string, GradableItem>();
  for (const l of lessons) {
    m.set(l.exercise.id, { kind: "exercise", id: l.exercise.id, title: l.exercise.title, concepts: l.exercise.concepts, testIds: l.exercise.tests.map((t) => t.id), hints: l.exercise.hints, solution: l.exercise.solution, lessonId: l.id });
    m.set(l.drill.id, { kind: "drill", id: l.drill.id, title: l.drill.title, concepts: l.drill.concepts, testIds: l.drill.tests.map((t) => t.id), hints: l.drill.hints, solution: l.drill.solution, lessonId: l.id });
  }
  for (const d of extraDrills) m.set(d.id, { kind: "drill", id: d.id, title: d.title, concepts: d.concepts, testIds: d.tests.map((t) => t.id), hints: d.hints, solution: d.solution });
  for (const p of projects) for (const ms of p.milestones) m.set(ms.id, { kind: "milestone", id: ms.id, title: ms.title, concepts: p.concepts, testIds: ms.tests.map((t) => t.id), hints: ms.hints, solution: ms.solution, altSolutions: ms.altSolutions, projectId: p.id, decisionId: ms.decision?.id });
  for (const r of reviewItems) m.set(r.id, { kind: "review", id: r.id, title: r.title, concepts: r.concepts, testIds: r.tests.map((t) => t.id), hints: r.hints, solution: r.solution });
  return m;
})();

/** Concepts a lesson's mastery check covers, with question ids. */
export function lessonForConcept(conceptId: string) {
  return lessons.find((l) => l.concepts.includes(conceptId));
}

import { buildCatalog } from "@/lib/learner/catalog";
/** Compact index for the client-side learner engine. */
export const catalog = buildCatalog({ stages, concepts, lessons, extraDrills, projects, reviewItems });
