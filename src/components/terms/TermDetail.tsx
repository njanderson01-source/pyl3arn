"use client";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "../AppProvider";
import { AskGrok } from "../AskGrok";
import { getTerm, categoryOf } from "@content/glossary";
import { buildTermGrokPrompt } from "@/lib/grokPrompt";
import { termStatus, isDueToday } from "@/lib/learner/terms";

export function TermDetail({ termId }: { termId: string }) {
  const { state } = useApp();
  const [now] = useState(() => Date.now());
  const t = getTerm(termId)!;
  const cat = categoryOf(t.category);
  const related = t.related.map((id) => getTerm(id)!).filter(Boolean);
  const card = state.terms && Object.hasOwn(state.terms, t.id) ? state.terms[t.id] : undefined;
  const status = termStatus(card);
  const fmt = (ms: number) => new Date(ms).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const practice = !card ? "Not practised yet."
    : `${status === "learned" ? "Learned" : "Learning"}. ${isDueToday(card, now) ? "Due for practice today." : `Next practice ${fmt(card.dueAt)}.`}`;

  return (
    <article className="page page-narrow stack term-detail" data-testid="term-detail">
      <Link href="/terms" className="back-link" data-testid="back-to-terms">← All terms</Link>
      <header>
        <p className="label" style={{ margin: 0 }}>{cat.title}</p>
        <h1 style={{ marginTop: 6 }} data-testid="term-title">{t.term}</h1>
        {t.aliases.length > 0 && <p className="small muted" style={{ margin: 0 }}>Also called: {t.aliases.join(", ")}</p>}
      </header>

      <section className="card" aria-labelledby="def-h">
        <h2 id="def-h">What it means</h2>
        <p className="term-def" data-testid="term-definition">{t.definition}</p>
      </section>

      <section className="card" aria-labelledby="ex-h">
        <h2 id="ex-h">Example</h2>
        <p data-testid="term-example">{t.example}</p>
        {t.code && (
          <pre className="md-code" tabIndex={0} aria-label={`Python example for ${t.term}`} data-testid="term-code"><code>{t.code}</code></pre>
        )}
      </section>

      <section className="card" aria-labelledby="why-h">
        <h2 id="why-h">Why it matters for AI evaluation</h2>
        <p data-testid="term-why">{t.whyEval}</p>
      </section>

      <section className="card" aria-labelledby="rel-h">
        <h2 id="rel-h">Related terms</h2>
        <ul className="chips term-related" data-testid="term-related">
          {related.map((r) => <li key={r.id}><Link href={`/terms/${r.id}`} className="chip">{r.term}</Link></li>)}
        </ul>
      </section>

      <section className="card" aria-labelledby="more-h">
        <h2 id="more-h">Want more?</h2>
        <p className="small muted" style={{ margin: 0 }} data-testid="term-practice-status">Your practice: {practice}</p>
        <AskGrok
          blurb="Copies a question about this term (with the definition above) and opens grok.com for a deeper explanation."
          prompt={(compact) => buildTermGrokPrompt({ term: t.term, aliases: t.aliases, categoryTitle: cat.title, definition: t.definition, example: t.example, code: t.code, whyEval: t.whyEval, relatedTerms: related.map((r) => r.term) }, compact)}
        />
      </section>
    </article>
  );
}
