/**
 * Lightweight curriculum index the learner engine needs (ids, order, concepts, prerequisites).
 * Built on the server from the content modules and passed to the client, so the full lesson bodies
 * are only sent to the pages that display them.
 */
export type ItemKind = "exercise" | "drill" | "milestone" | "review";

export interface CatalogItem {
  kind: ItemKind; id: string; title: string; concepts: string[]; testIds: string[];
  lessonId: string | null; projectId: string | null; decisionId: string | null;
}
export interface Catalog {
  stages: { id: string; title: string }[];
  concepts: { id: string; title: string; stage: string }[];
  lessons: { id: string; stage: string; title: string; minutes: number; concepts: string[]; prerequisites: string[]; exerciseId: string; drillId: string; checkSize: number }[];
  projects: { id: string; title: string; concepts: string[]; prerequisites: string[]; milestones: { id: string; title: string; decisionId: string | null }[] }[];
  reviewItems: { id: string; concept: string; title: string }[];
  items: Record<string, CatalogItem>;
}

interface ContentLike {
  stages: { id: string; title: string }[];
  concepts: { id: string; title: string; stage: string }[];
  lessons: { id: string; stage: string; title: string; minutes: number; concepts: string[]; prerequisites: string[]; masteryCheck: unknown[];
    exercise: { id: string; title: string; concepts: string[]; tests: { id: string }[] };
    drill: { id: string; title: string; concepts: string[]; tests: { id: string }[] } }[];
  extraDrills: { id: string; title: string; concepts: string[]; tests: { id: string }[] }[];
  projects: { id: string; title: string; concepts: string[]; prerequisites: string[];
    milestones: { id: string; title: string; tests: { id: string }[]; decision?: { id: string } }[] }[];
  reviewItems: { id: string; title: string; concept: string; concepts: string[]; tests: { id: string }[] }[];
}

export function buildCatalog(c: ContentLike): Catalog {
  const items: Record<string, CatalogItem> = {};
  const add = (i: CatalogItem) => { items[i.id] = i; };
  for (const l of c.lessons) {
    add({ kind: "exercise", id: l.exercise.id, title: l.exercise.title, concepts: l.exercise.concepts, testIds: l.exercise.tests.map((t) => t.id), lessonId: l.id, projectId: null, decisionId: null });
    add({ kind: "drill", id: l.drill.id, title: l.drill.title, concepts: l.drill.concepts, testIds: l.drill.tests.map((t) => t.id), lessonId: l.id, projectId: null, decisionId: null });
  }
  for (const d of c.extraDrills) add({ kind: "drill", id: d.id, title: d.title, concepts: d.concepts, testIds: d.tests.map((t) => t.id), lessonId: null, projectId: null, decisionId: null });
  for (const p of c.projects) for (const m of p.milestones) add({ kind: "milestone", id: m.id, title: m.title, concepts: p.concepts, testIds: m.tests.map((t) => t.id), lessonId: null, projectId: p.id, decisionId: m.decision?.id ?? null });
  for (const r of c.reviewItems) add({ kind: "review", id: r.id, title: r.title, concepts: r.concepts, testIds: r.tests.map((t) => t.id), lessonId: null, projectId: null, decisionId: null });
  return {
    stages: c.stages.map((s) => ({ id: s.id, title: s.title })),
    concepts: c.concepts.map((x) => ({ id: x.id, title: x.title, stage: x.stage })),
    lessons: c.lessons.map((l) => ({ id: l.id, stage: l.stage, title: l.title, minutes: l.minutes, concepts: l.concepts, prerequisites: l.prerequisites, exerciseId: l.exercise.id, drillId: l.drill.id, checkSize: l.masteryCheck.length })),
    projects: c.projects.map((p) => ({ id: p.id, title: p.title, concepts: p.concepts, prerequisites: p.prerequisites, milestones: p.milestones.map((m) => ({ id: m.id, title: m.title, decisionId: m.decision?.id ?? null })) })),
    reviewItems: c.reviewItems.map((r) => ({ id: r.id, concept: r.concept, title: r.title })),
    items,
  };
}
