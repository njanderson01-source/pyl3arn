/**
 * The learner's whole state, stored in the browser (IndexedDB). One versioned JSON document keeps writes
 * atomic (a single put) and makes backup/restore trivial. Validated with zod on load and on import.
 */
import { z } from "zod";

export const STATE_VERSION = 1;

export const SettingsSchema = z.object({
  theme: z.enum(["system", "light", "dark"]).default("dark"),
  fontSize: z.number().int().min(12).max(24).default(15),
  extraKeys: z.boolean().default(true),
  reducedMotion: z.boolean().default(false),
  tutorEnabled: z.boolean().default(true),
  autosave: z.boolean().default(true),
});
export type Settings = z.infer<typeof SettingsSchema>;
export const DEFAULT_SETTINGS: Settings = SettingsSchema.parse({});

const ts = z.number().finite().nonnegative();
const str = (max: number) => z.string().max(max);

export const AttemptSchema = z.object({
  id: str(40),
  kind: z.enum(["exercise", "drill", "milestone", "review", "check"]),
  itemId: str(120),
  lessonId: str(80).nullable(),
  projectId: str(80).nullable(),
  concepts: z.array(str(80)).max(20),
  passed: z.boolean(),
  testsPassed: z.number().int().min(0),
  testsTotal: z.number().int().min(0),
  results: z.array(z.object({ id: str(80), passed: z.boolean() })).max(100),
  code: str(100_000).nullable(),
  errorType: str(60).nullable(),
  hintsUsed: z.number().int().min(0).max(3),
  solutionViewed: z.boolean(),
  at: ts,
});
export type Attempt = z.infer<typeof AttemptSchema>;

export const LessonProgressSchema = z.object({
  status: z.enum(["in_progress", "completed"]),
  steps: z.array(str(40)).max(40),
  startedAt: ts,
  updatedAt: ts,
  completedAt: ts.nullable(),
});

export const ProjectStateSchema = z.object({
  status: z.enum(["in_progress", "completed"]),
  completed: z.array(str(120)).max(50),
  decisions: z.record(str(80), str(80)),
  reflections: z.record(str(120), str(5000)),
  startedAt: ts,
  updatedAt: ts,
  completedAt: ts.nullable(),
});
export type ProjectState = z.infer<typeof ProjectStateSchema>;

export const MasteryEntrySchema = z.object({
  level: z.number().int().min(0).max(5),
  needsReview: z.boolean(),
  evidence: z.record(z.string(), z.unknown()),
  updatedAt: ts,
});

export const ReviewEntrySchema = z.object({
  reason: z.enum(["struggled", "solution", "mistake", "spaced"]),
  dueAt: ts,
  intervalDays: z.number().int().min(0).max(365),
  streak: z.number().int().min(0),
  lastItemId: str(120).nullable(),
  createdAt: ts,
  updatedAt: ts,
});
export type ReviewEntry = z.infer<typeof ReviewEntrySchema>;

export const MistakeSchema = z.object({
  errorType: str(60),
  conceptId: str(80).nullable(),
  count: z.number().int().min(0),
  example: str(300),
  lastSeenAt: ts,
});

export const ActivitySchema = z.object({ type: str(40), summary: str(300), ref: str(120).nullable(), at: ts });

export const TutorMessageSchema = z.object({ role: z.enum(["user", "assistant"]), content: str(8000), at: ts });
export type TutorMessage = z.infer<typeof TutorMessageSchema>;

/**
 * AI Terms flashcards: one entry per glossary term the learner has practised (Leitner-style spaced repetition,
 * see src/lib/learner/terms.ts). Optional so older states and backups (which don't have it) stay valid and keep
 * their checksums; it is only written once the learner grades a first card.
 */
export const TermCardSchema = z.object({
  /** 0 = learning (missed last time), 1–5 = remembered that many times in a row. */
  box: z.number().int().min(0).max(5),
  dueAt: ts,
  reviews: z.number().int().min(0),
  lapses: z.number().int().min(0),
  lastReviewedAt: ts,
});
export type TermCard = z.infer<typeof TermCardSchema>;

export const LearnerStateSchema = z.object({
  version: z.literal(STATE_VERSION),
  createdAt: ts,
  updatedAt: ts,
  onboarded: z.boolean(),
  settings: SettingsSchema,
  lessons: z.record(str(80), LessonProgressSchema),
  attempts: z.array(AttemptSchema).max(5000),
  /** Highest hint level unlocked per item (1–3 hints, 4 = solution revealed) and when the solution was revealed. */
  hints: z.record(str(120), z.object({ level: z.number().int().min(0).max(4), revealedAt: ts.nullable() })),
  code: z.record(str(160), z.object({ code: str(100_000), stdin: str(10_000), at: ts })),
  projects: z.record(str(80), ProjectStateSchema),
  mastery: z.record(str(80), MasteryEntrySchema),
  review: z.record(str(80), ReviewEntrySchema),
  mistakes: z.record(str(160), MistakeSchema),
  activity: z.array(ActivitySchema).max(500),
  diagnostic: z.object({ takenAt: ts, score: z.number().int(), total: z.number().int(), recommendedLesson: str(80) }).nullable(),
  tutor: z.record(str(160), z.array(TutorMessageSchema).max(60)),
  terms: z.record(str(80), TermCardSchema).optional(),
});
export type LearnerState = z.infer<typeof LearnerStateSchema>;

export function emptyState(now = Date.now()): LearnerState {
  return {
    version: STATE_VERSION, createdAt: now, updatedAt: now, onboarded: false, settings: { ...DEFAULT_SETTINGS },
    lessons: {}, attempts: [], hints: {}, code: {}, projects: {}, mastery: {}, review: {}, mistakes: {}, activity: [], diagnostic: null, tutor: {},
  };
}

/** Upgrades older documents to the current version. Throws if the document is from a newer app version. */
export function migrateState(raw: unknown): LearnerState {
  if (!raw || typeof raw !== "object") throw new StateError("not_object", "The saved data isn't a learner state.");
  const v = (raw as { version?: unknown }).version;
  if (typeof v !== "number") throw new StateError("no_version", "The saved data has no version number.");
  if (v > STATE_VERSION) throw new StateError("too_new", `This data comes from a newer version of the app (v${v}). Update the app first.`);
  // v1 is the first version; future migrations go here (v1 → v2 …).
  const parsed = LearnerStateSchema.safeParse({ ...emptyState(0), ...raw, settings: { ...DEFAULT_SETTINGS, ...((raw as { settings?: object }).settings ?? {}) } });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new StateError("invalid", `The data failed validation at "${issue.path.join(".") || "(root)"}": ${issue.message}`);
  }
  return parsed.data;
}

export class StateError extends Error {
  constructor(public code: string, message: string) { super(message); }
}
