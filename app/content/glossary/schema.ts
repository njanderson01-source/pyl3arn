// Schema for the "AI Terms" glossary. The terms themselves live in ./terms.ts (plain data, no UI code).
import { z } from "zod";

export const GLOSSARY_CATEGORIES = [
  { id: "models", title: "How models work", short: "Models" },
  { id: "prompting", title: "Prompts and outputs", short: "Prompts" },
  { id: "evaluation", title: "Evaluation and safety", short: "Evaluation" },
  { id: "systems", title: "APIs and systems", short: "Systems" },
  { id: "code", title: "Code and data basics", short: "Code & data" },
] as const;

export type GlossaryCategoryId = (typeof GLOSSARY_CATEGORIES)[number]["id"];
const categoryIds = GLOSSARY_CATEGORIES.map((c) => c.id) as [GlossaryCategoryId, ...GlossaryCategoryId[]];

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const GlossaryTermSchema = z.object({
  /** URL slug: lowercase words joined by hyphens (e.g. "kv-cache"). Never rename one: practice progress is keyed by it. */
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60),
  /** The name shown on the card. */
  term: text(1, 60),
  /** True synonyms, shown as "Also called" (e.g. "nucleus sampling" for top-p). */
  aliases: z.array(text(1, 60)).max(8).default([]),
  /** Search-only words that are related but NOT synonyms (e.g. "prompt caching" finds KV cache). Never shown as "Also called". */
  keywords: z.array(text(1, 60)).max(10).default([]),
  category: z.enum(categoryIds),
  /** Plain-English, beginner-level, 1–2 sentences. */
  definition: text(20, 420),
  /** A concrete example in words. */
  example: text(10, 500),
  /** Optional short Python snippet (illustrative; see the comments inside for anything that needs an API client). */
  code: z.string().max(1400).transform((s) => s.replace(/^\n+|\s+$/g, "")).optional(),
  /** Why it matters for AI evaluation: one sentence. */
  whyEval: text(20, 320),
  /** Ids of related terms (must exist). */
  related: z.array(z.string()).min(1).max(6),
});
export type GlossaryTerm = z.infer<typeof GlossaryTermSchema>;
export type GlossaryTermInput = z.input<typeof GlossaryTermSchema>;
