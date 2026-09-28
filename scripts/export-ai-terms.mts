// Writes the AI Terms glossary as Markdown. Usage: npm run terms:md [-- <output path>]
// Default output: ../AI-TERMS.md (i.e. /workspace/pytutor/AI-TERMS.md). The app also serves it at /ai-terms.md.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { glossaryMarkdown, glossary } from "../content/glossary/index.ts";

const out = resolve(process.argv[2] ?? resolve(import.meta.dirname, "..", "..", "AI-TERMS.md"));
writeFileSync(out, glossaryMarkdown() + "\n");
console.log(`Wrote ${glossary.length} terms to ${out}`);
