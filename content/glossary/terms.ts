/**
 * AI Terms glossary: the content. Edit freely; no UI code needs to change.
 * Every term needs: id, term, category, definition (1–2 plain sentences), example, whyEval (1 sentence), related ids.
 * `code` is optional. Snippets that call a model API use a placeholder `client` or `call_model` and say so.
 * tests/unit/glossary.test.ts checks every field, duplicates, related links, and that every snippet is valid Python.
 * Order matters a little: new practice cards are drawn round-robin across categories, in this order.
 */
import type { GlossaryTermInput } from "./schema";
import { modelTerms } from "./terms-models";
import { promptingTerms } from "./terms-prompting";
import { evaluationTerms } from "./terms-evaluation";
import { systemsTerms } from "./terms-systems";
import { codeTerms } from "./terms-code";

export const terms: GlossaryTermInput[] = [...modelTerms, ...promptingTerms, ...evaluationTerms, ...systemsTerms, ...codeTerms];
