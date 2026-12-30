import { describe, it, expect } from "vitest";
import { glossary, getTerm, searchTerms, glossaryMarkdown, normalize, GLOSSARY_CATEGORIES } from "@content/glossary";
import { terms as rawTerms } from "@content/glossary/terms";
import { buildTermGrokPrompt, grokLink, GROK_MAX_URL } from "@/lib/grokPrompt";
import { getSandbox } from "../helpers/pyodide-node";

const sentences = (s: string) => s.split(/(?<=[.!?])\s+(?=[A-Z"“(])/).filter(Boolean);

describe("AI Terms glossary data", () => {
  it("has a sensible number of terms, in every category", () => {
    expect(glossary.length).toBe(93);
    for (const c of GLOSSARY_CATEGORIES) expect(glossary.filter((t) => t.category === c.id).length, c.id).toBeGreaterThanOrEqual(8);
    expect(rawTerms.length).toBe(glossary.length);
  });

  it("every term has all fields filled in", () => {
    for (const t of glossary) {
      for (const f of ["id", "term", "category", "definition", "example", "whyEval"] as const) expect(String(t[f]).trim().length, `${t.id}.${f}`).toBeGreaterThan(0);
      expect(t.related.length, `${t.id}.related`).toBeGreaterThan(0);
      // Beginner-level: short definition (1–2 sentences, 3 at most with an abbreviation) and a one-sentence "why".
      expect(sentences(t.definition).length, `${t.id} definition`).toBeLessThanOrEqual(3);
      expect(sentences(t.whyEval).length, `${t.id} whyEval`).toBe(1);
      if (t.code !== undefined) expect(t.code.trim().length, `${t.id}.code`).toBeGreaterThan(0);
    }
  });

  it("has no duplicate ids, names or aliases that collide with another term's name", () => {
    const ids = glossary.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = glossary.map((t) => normalize(t.term));
    expect(new Set(names).size).toBe(names.length);
    for (const t of glossary) for (const a of t.aliases) {
      const clash = glossary.find((o) => o.id !== t.id && normalize(o.term) === normalize(a));
      expect(clash?.id, `${t.id} alias "${a}"`).toBeUndefined();
    }
    expect(ids).not.toContain("practice"); // /terms/practice is the flashcard route
    // "Also called" must only list true synonyms; related-but-different words belong in keywords.
    for (const t of glossary) for (const k of t.keywords) expect(t.aliases.map(normalize), `${t.id}: "${k}"`).not.toContain(normalize(k));
    expect(getTerm("kv-cache")!.aliases).not.toContain("prompt caching");
  });

  it("every related term exists, isn't itself, and isn't listed twice", () => {
    for (const t of glossary) {
      expect(new Set(t.related).size, t.id).toBe(t.related.length);
      expect(t.related, t.id).not.toContain(t.id);
      for (const r of t.related) expect(getTerm(r), `${t.id} → ${r}`).toBeDefined();
    }
  });

  it("new terms and revised cross-links are wired both ways", () => {
    const pairs: [string, string][] = [["reasoning-model", "chain-of-thought"], ["reasoning-model", "inference"], ["reasoning-model", "latency"], ["reasoning-model", "token"],
      ["pass-at-k", "benchmark"], ["pass-at-k", "eval"], ["pass-at-k", "accuracy"], ["pass-at-k", "sampling"],
      ["over-refusal", "guardrails"], ["over-refusal", "false-positive"], ["over-refusal", "jailbreak"], ["over-refusal", "precision"], ["context-window", "max-tokens"]];
    for (const [a, b] of pairs) {
      expect(getTerm(a)!.related, `${a} → ${b}`).toContain(b);
      expect(getTerm(b)!.related, `${b} → ${a}`).toContain(a);
    }
    expect(getTerm("reasoning-model")!.category).toBe("models");
    expect(getTerm("pass-at-k")!.category).toBe("evaluation");
    expect(getTerm("over-refusal")!.category).toBe("evaluation");
  });

  it("includes the requested examples and the core evaluation vocabulary", () => {
    for (const id of ["inference", "parse", "kv-cache", "top-p", "token", "tokenizer", "context-window", "prompt", "system-prompt", "temperature", "top-k", "logits",
      "embedding", "vector", "parameters", "training", "fine-tuning", "rlhf", "hallucination", "grounding", "rag", "latency", "throughput", "attention", "transformer",
      "quantization", "benchmark", "eval", "ground-truth", "precision", "recall", "rubric", "llm-as-judge", "guardrails", "jailbreak", "prompt-injection", "rate-limit",
      "streaming", "structured-output", "tool-calling", "agent", "model-card", "api", "endpoint", "request-response", "json", "serialize", "schema", "http-status-code",
      "api-key", "environment-variable", "cache", "cpu", "gpu", "memory", "batch", "pipeline", "regex", "string", "encoding", "utf-8", "algorithm", "runtime",
      "dependency", "sdk", "cli", "log", "reasoning-model", "pass-at-k", "over-refusal"]) expect(getTerm(id), id).toBeDefined();
  });

  it("every Python snippet is valid Python (checked by real CPython in Pyodide)", async () => {
    const py = await getSandbox();
    const withCode = glossary.filter((t) => t.code);
    expect(withCode.length).toBeGreaterThan(30);
    for (const t of withCode) {
      const res = py.run(`import ast\nast.parse(${JSON.stringify(t.code)})\nprint("ok")`);
      expect(res.error?.message ?? res.output.trim(), t.id).toBe("ok");
    }
  });

  it("self-contained snippets print what their comments say", async () => {
    const py = await getSandbox();
    const expectOut: Record<string, string[]> = {
      "top-p": ["['cat', 'dog', 'bird']"], "top-k": ["['cat', 'dog']"], logits: ["{'cat': 0.71, 'dog': 0.26, 'car': 0.04}"],
      temperature: ["[0.88, 0.12, 0.0]", "[0.55, 0.33, 0.12]"], vector: ["0.95", "0.27"], f1: ["0.73"], recall: ["0.67"], precision: ["0.8"],
      accuracy: ["0.75"], parse: ["43", "Parse error: Expecting property name enclosed in double quotes"], regex: ["42"], eval: ["1/2 passed"],
      sycophancy: ["False", "0.30000000000000004"], quantization: ["16 bits: 14.0 GB", "4 bits: 3.5 GB"], string: ["9", "hello, ai", "Hello"],
      "pass-at-k": ["0.3\n0.92"], "over-refusal": ["over-refusal rate: 0.5", "harmful compliance rate: 0.5"],
    };
    for (const [id, lines] of Object.entries(expectOut)) {
      const res = py.run(getTerm(id)!.code!);
      expect(res.error, id).toBeNull();
      for (const l of lines) expect(res.output, id).toContain(l);
    }
  }, 120_000);
});

describe("AI Terms search", () => {
  it("finds terms by name, alias and spelling variants", () => {
    expect(searchTerms("kv cache")[0].id).toBe("kv-cache");
    expect(searchTerms("KV-Cache")[0].id).toBe("kv-cache");
    expect(searchTerms("top p")[0].id).toBe("top-p");
    expect(searchTerms("top_p")[0].id).toBe("top-p");
    expect(searchTerms("nucleus")[0].id).toBe("top-p");
    expect(searchTerms("Inference")[0].id).toBe("inference");
    expect(searchTerms("parse")[0].id).toBe("parse");
    expect(searchTerms("429").map((t) => t.id)).toContain("http-status-code");
    // Search-only keywords (related words that are not synonyms) still find the term.
    expect(searchTerms("prompt caching")[0].id).toBe("kv-cache");
    expect(searchTerms("timeout")[0].id).toBe("retry");
    expect(searchTerms("cosine similarity")[0].id).toBe("vector");
    expect(searchTerms("pass@1")[0].id).toBe("pass-at-k");
    expect(searchTerms("over-refusal")[0].id).toBe("over-refusal");
    expect(searchTerms("reasoning model")[0].id).toBe("reasoning-model");
    expect(searchTerms("swe-bench")[0].id).toBe("benchmark");
    expect(searchTerms("mixture of experts")[0].id).toBe("parameters");
  });
  it("filters by category and returns nothing for nonsense", () => {
    const evalOnly = searchTerms("", "evaluation");
    expect(evalOnly.length).toBeGreaterThan(0);
    expect(evalOnly.every((t) => t.category === "evaluation")).toBe(true);
    expect(searchTerms("", "all").length).toBe(glossary.length);
    expect(searchTerms("zzqqxx")).toEqual([]);
    expect(searchTerms("kv cache", "code")).toEqual([]);
  });
});

describe("AI Terms exports", () => {
  it("Markdown export contains every term with all sections", () => {
    const md = glossaryMarkdown();
    for (const t of glossary) expect(md).toContain(`### ${t.term}`);
    expect(md.match(/\*\*Why it matters for AI evaluation:\*\*/g)?.length).toBe(glossary.length);
    expect(md).toContain("```python");
  });
  it("Ask Grok prompt for a term includes the definition, asks for a check, and fits a prefilled link", () => {
    const t = getTerm("kv-cache")!;
    const args = { term: t.term, aliases: t.aliases, categoryTitle: "How models work", definition: t.definition, example: t.example, code: t.code, whyEval: t.whyEval, relatedTerms: ["Attention"] };
    const full = buildTermGrokPrompt(args);
    expect(full).toContain('"KV cache"');
    expect(full).toContain(t.definition);
    expect(full).toMatch(/wrong, outdated or oversimplified/);
    expect(full).toContain("AI systems evaluator");
    for (const x of glossary) {
      const a = { ...args, term: x.term, aliases: x.aliases, definition: x.definition, example: x.example, code: x.code, whyEval: x.whyEval };
      const link = grokLink(buildTermGrokPrompt(a), buildTermGrokPrompt(a, true));
      expect(link.prefilled, x.id).toBe(true);
      expect(link.url.length).toBeLessThanOrEqual(GROK_MAX_URL);
    }
  });
});
