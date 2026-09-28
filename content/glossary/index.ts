// Validated AI Terms glossary plus small pure helpers (search, lookup, Markdown export). No UI code here.
import { z } from "zod";
import { GLOSSARY_CATEGORIES, GlossaryTermSchema, type GlossaryCategoryId, type GlossaryTerm } from "./schema";
import { terms as rawTerms } from "./terms";

export { GLOSSARY_CATEGORIES, type GlossaryCategoryId, type GlossaryTerm };

export const glossary: GlossaryTerm[] = z.array(GlossaryTermSchema).parse(rawTerms);
const byId = new Map(glossary.map((t) => [t.id, t]));

export function getTerm(id: string): GlossaryTerm | undefined { return byId.get(id); }
export function categoryOf(id: GlossaryCategoryId) { return GLOSSARY_CATEGORIES.find((c) => c.id === id)!; }

/** Lowercase, and treat hyphens/underscores/slashes/dots as spaces so "kv cache", "KV-cache" and "top_p" all match. */
export function normalize(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[-_/.()]+/g, " ").replace(/\s+/g, " ").trim();
}
const squash = (s: string) => s.replace(/ /g, "");

/**
 * Filters and ranks terms for the search box. Name/alias matches come first (exact, then prefix, then contains),
 * then search keywords, then matches in the definition. Empty query = all terms in glossary order.
 */
export function searchTerms(query: string, category: GlossaryCategoryId | "all" = "all", list: GlossaryTerm[] = glossary): GlossaryTerm[] {
  const inCat = category === "all" ? list : list.filter((t) => t.category === category);
  const q = normalize(query);
  if (!q) return inCat;
  const qs = squash(q);
  const scored: { t: GlossaryTerm; score: number; i: number }[] = [];
  inCat.forEach((t, i) => {
    let score = 0;
    const rank = (words: string[], weight: number) => {
      for (const n of words.map(normalize)) {
        const ns = squash(n);
        if (n === q || ns === qs) score = Math.max(score, 100 * weight);
        else if (n.startsWith(q) || ns.startsWith(qs)) score = Math.max(score, 60 * weight);
        else if (n.includes(q) || ns.includes(qs)) score = Math.max(score, 40 * weight);
      }
    };
    rank([t.term, ...t.aliases], 1);
    rank(t.keywords, 0.5);
    if (!score && normalize(t.definition).includes(q)) score = 10;
    if (score) scored.push({ t, score, i });
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).map((x) => x.t);
}

/** The whole glossary as Markdown (for copying into another chat app). Also written to AI-TERMS.md. */
export function glossaryMarkdown(list: GlossaryTerm[] = glossary) {
  const out: string[] = [];
  out.push("# AI Terms", "");
  out.push(`${list.length} terms for an AI systems evaluator, in ${GLOSSARY_CATEGORIES.length} groups. From the Python for AI Tutor app.`, "");
  for (const c of GLOSSARY_CATEGORIES) {
    const inCat = list.filter((t) => t.category === c.id);
    if (!inCat.length) continue;
    out.push(`## ${c.title} (${inCat.length})`, "");
    for (const t of inCat) {
      out.push(`### ${t.term}`, "");
      if (t.aliases.length) out.push(`*Also called:* ${t.aliases.join(", ")}`, "");
      out.push(`**Definition:** ${t.definition}`, "");
      out.push(`**Example:** ${t.example}`, "");
      if (t.code) out.push("```python", t.code, "```", "");
      out.push(`**Why it matters for AI evaluation:** ${t.whyEval}`, "");
      out.push(`**Related:** ${t.related.map((r) => byId.get(r)?.term ?? r).join(", ")}`, "");
    }
  }
  return out.join("\n");
}
