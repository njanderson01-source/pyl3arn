import { z } from "zod";

/** Tagged template that keeps backslashes literal, so Python code reads naturally. */
export const py = (strings: TemplateStringsArray, ...values: unknown[]) =>
  String.raw({ raw: strings.raw }, ...values).replace(/^\n/, "").replace(/\n[ \t]*$/, "\n");
/** Markdown helper: strips common indentation. */
export const md = (strings: TemplateStringsArray, ...values: unknown[]) => {
  const text = String.raw({ raw: strings.raw }, ...values).replace(/^\n/, "");
  const lines = text.split("\n");
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length));
  // Inside template literals, inline code is written as \`code\`; unescape it here.
  return lines.map((l) => l.slice(indent)).join("\n").replace(/\\`/g, "`").trim();
};

export const ERROR_TYPES = [
  "SyntaxError", "NameError", "TypeError", "IndexError", "KeyError", "ValueError",
  "WrongCondition", "WrongLoop", "WrongReturn", "WrongAssumption", "IncorrectDataHandling",
] as const;

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "ids are lowercase-kebab-case");
const nonEmpty = z.string().trim().min(1);

export const TestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: nonEmpty,      // shown to learner, e.g. "add(2, 3) returns 5"
  code: nonEmpty,      // hidden Python using harness helpers
});

export const HintsSchema = z.tuple([nonEmpty, nonEmpty, nonEmpty]); // conceptual, specific, approach
export const SolutionSchema = z.object({ code: nonEmpty, explanation: nonEmpty });

const runnable = {
  stdin: z.string().optional(),
  files: z.record(z.string(), z.string()).optional(),
  /** Simulated command-line arguments (sys.argv[1:]); the browser has no real shell. */
  argv: z.array(z.string()).optional(),
};

export const ExerciseSchema = z.object({
  id,
  title: nonEmpty,
  instructions: nonEmpty,
  starter: z.string(),
  ...runnable,
  tests: z.array(TestSchema).min(2),
  hints: HintsSchema,
  solution: SolutionSchema,
  concepts: z.array(id).min(1),
});

export const DrillSchema = z.object({
  id,
  title: nonEmpty,
  errorType: z.enum(ERROR_TYPES),
  scenario: nonEmpty,                 // what the program is supposed to do
  buggyCode: nonEmpty,
  ...runnable,
  tests: z.array(TestSchema).min(1),
  what: nonEmpty,
  why: nonEmpty,
  where: nonEmpty,
  diagnose: nonEmpty,
  fix: nonEmpty,
  prevent: nonEmpty,
  hints: HintsSchema,
  solution: SolutionSchema,
  concepts: z.array(id).min(1),
});

export const McqSchema = z.object({
  id,
  prompt: nonEmpty,
  code: z.string().optional(),
  choices: z.array(nonEmpty).min(2).max(5),
  answer: z.number().int().min(0),
  explanation: nonEmpty,
  concept: id,
}).refine((q) => q.answer < q.choices.length, "answer index out of range");

export const LessonSchema = z.object({
  id,
  stage: id,
  order: z.number().int(),
  title: nonEmpty,
  summary: nonEmpty,
  minutes: z.number().int().min(5).max(90),
  concepts: z.array(id).min(1),
  prerequisites: z.array(id),
  objective: nonEmpty,
  whyItMatters: nonEmpty,
  explanation: nonEmpty,
  syntax: z.object({ code: nonEmpty, notes: nonEmpty }),
  example: z.object({ code: nonEmpty, ...runnable, walkthrough: nonEmpty }),
  reverseEngineering: z.object({
    prompt: nonEmpty,
    questions: z.array(z.object({ q: nonEmpty, a: nonEmpty })).min(2),
  }),
  prediction: z.object({
    code: nonEmpty,
    ...runnable,
    question: nonEmpty,
    choices: z.array(nonEmpty).min(2).max(5),
    answer: z.number().int().min(0),
    explanation: nonEmpty,
  }).refine((p) => p.answer < p.choices.length, "prediction answer out of range"),
  experiment: z.object({
    instructions: nonEmpty,
    code: nonEmpty,
    ...runnable,
    tryThis: z.array(nonEmpty).min(2),
    /** Set when the experiment deliberately never ends (e.g. to practise the Stop button). */
    infinite: z.boolean().optional(),
  }),
  exercise: ExerciseSchema,
  drill: DrillSchema,
  explainBack: z.object({ prompt: nonEmpty, keyPoints: z.array(nonEmpty).min(2) }),
  masteryCheck: z.array(McqSchema).min(3),
});

export const ConceptSchema = z.object({ id, title: nonEmpty, stage: id, description: nonEmpty });
export const StageSchema = z.object({ id, order: z.number().int(), title: nonEmpty, description: nonEmpty });

export const MilestoneSchema = z.object({
  id,
  title: nonEmpty,
  instructions: nonEmpty,
  starter: z.string(),   // used when the learner has no previous milestone code
  ...runnable,
  decision: z.object({
    id,
    question: nonEmpty,
    options: z.array(z.object({ id, label: nonEmpty, tradeoff: nonEmpty })).min(2),
  }).optional(),
  tests: z.array(TestSchema).min(2),
  hints: HintsSchema,
  solution: SolutionSchema,
  /** Solutions for non-default decision options (keyed by option id), when tests depend on the decision. */
  altSolutions: z.record(z.string(), SolutionSchema).optional(),
});

export const ProjectSchema = z.object({
  id,
  order: z.number().int(),
  title: nonEmpty,
  summary: nonEmpty,
  brief: nonEmpty,
  concepts: z.array(id).min(1),
  prerequisites: z.array(id),   // lesson ids
  milestones: z.array(MilestoneSchema).min(3),
  reflection: nonEmpty,
});

export const ReviewItemSchema = ExerciseSchema.extend({ concept: id });

export const DiagnosticSchema = z.array(McqSchema.and(z.object({ lesson: id }))).min(5);

export type Test = z.infer<typeof TestSchema>;
export type Exercise = z.infer<typeof ExerciseSchema>;
export type Drill = z.infer<typeof DrillSchema>;
export type Mcq = z.infer<typeof McqSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type Concept = z.infer<typeof ConceptSchema>;
export type Stage = z.infer<typeof StageSchema>;
export type Milestone = z.infer<typeof MilestoneSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type ReviewItem = z.infer<typeof ReviewItemSchema>;
export type ErrorType = (typeof ERROR_TYPES)[number];
