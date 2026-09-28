"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "../AppProvider";
import { glossary, searchTerms, categoryOf, GLOSSARY_CATEGORIES, type GlossaryCategoryId } from "@content/glossary";
import { termStats, termStatus, SESSION_SIZE } from "@/lib/learner/terms";
import { CopyMarkdown } from "./CopyMarkdown";

// Keeps the search and filter while the learner opens a term and comes back (this tab only; sessionStorage).
type Remembered = { q: string; cat: GlossaryCategoryId | "all" };
const SS_KEY = "python-ai-tutor:terms-search";
function loadRemembered(): Remembered {
  try {
    const r = JSON.parse(sessionStorage.getItem(SS_KEY) ?? "null") as Partial<Remembered> | null;
    const cat = GLOSSARY_CATEGORIES.some((c) => c.id === r?.cat) ? (r!.cat as GlossaryCategoryId) : "all";
    return { q: typeof r?.q === "string" ? r.q.slice(0, 100) : "", cat };
  } catch { return { q: "", cat: "all" }; }
}

const firstSentence = (s: string) => { const m = s.match(/^.*?[.!?](\s|$)/); return (m ? m[0] : s).trim(); };
const STATUS_LABEL = { new: "", learning: "Learning", learned: "Learned" } as const;

export function TermsHome() {
  const { state } = useApp();
  const [initial] = useState(loadRemembered);
  const [q, setQ] = useState(initial.q);
  const [cat, setCat] = useState<GlossaryCategoryId | "all">(initial.cat);
  const results = useMemo(() => searchTerms(q, cat), [q, cat]);
  const stats = useMemo(() => termStats(state, glossary), [state]);
  const update = (next: Partial<Remembered>) => {
    const merged = { q, cat, ...next };
    try { sessionStorage.setItem(SS_KEY, JSON.stringify(merged)); } catch { /* private mode: just don't remember */ }
    setQ(merged.q); setCat(merged.cat);
  };
  const canPractise = stats.dueToday > 0 || stats.new > 0;
  const sessionLen = Math.min(SESSION_SIZE, stats.dueToday + stats.new);

  return (
    <div className="page page-narrow stack terms">
      <div>
        <p className="label" style={{ margin: 0 }}>Reference and recall practice</p>
        <h1 style={{ marginTop: 6 }}>AI Terms</h1>
        <p className="terms-sub">{glossary.length} words you will meet as an AI evaluator, in plain English, with examples.</p>
      </div>

      <section className="card" aria-labelledby="practice-h" data-testid="terms-practice-card">
        <h2 id="practice-h">Recall practice</h2>
        <dl className="term-stats" data-testid="term-stats">
          <div><dt>Due today</dt><dd className="stat" data-testid="stat-due">{stats.dueToday}</dd></div>
          <div><dt>Learning</dt><dd className="stat" data-testid="stat-learning">{stats.learning}</dd></div>
          <div><dt>Learned</dt><dd className="stat" data-testid="stat-learned">{stats.learned}</dd></div>
        </dl>
        <p className="small muted" data-testid="stat-new">
          {stats.new} of {stats.total} terms not started yet. &quot;Learned&quot; means you remembered it on two different days in a row.
        </p>
        {canPractise ? (
          <Link href="/terms/practice" className="btn primary block" data-testid="start-practice">
            {stats.dueToday > 0 ? `Practise now: ${sessionLen} cards` : `Start practice: ${sessionLen} new cards`}
          </Link>
        ) : (
          <p className="small" data-testid="caught-up">All caught up. {stats.nextDueAt ? `Next card due ${new Date(stats.nextDueAt).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}.` : ""}</p>
        )}
      </section>

      <section className="card" aria-labelledby="browse-h">
        <h2 id="browse-h">Browse and search</h2>
        <label className="field" htmlFor="term-search">
          <span>Search terms</span>
          <input id="term-search" type="search" value={q} onChange={(e) => update({ q: e.target.value })} placeholder="e.g. KV cache, top-p, parse" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" data-testid="term-search" />
        </label>
        <div className="chips term-cats" role="group" aria-label="Category">
          {[{ id: "all" as const, short: "All" }, ...GLOSSARY_CATEGORIES].map((c) => (
            <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => update({ cat: c.id })} data-testid={`cat-${c.id}`}>{c.short}</button>
          ))}
        </div>
        <p className="small muted" aria-live="polite" data-testid="term-count">
          {results.length === glossary.length ? `All ${glossary.length} terms` : `${results.length} of ${glossary.length} terms`}
          {cat !== "all" ? ` in ${categoryOf(cat).title}` : ""}{q.trim() ? ` matching “${q.trim()}”` : ""}
        </p>
        {results.length === 0 ? (
          <div className="notice" data-testid="term-empty">
            <p style={{ margin: 0 }}>No terms match. Try a shorter word{cat !== "all" ? ", or choose All" : ""}.</p>
            {(q || cat !== "all") && <button type="button" className="btn ghost small" style={{ marginTop: 8 }} onClick={() => update({ q: "", cat: "all" })}>Clear search</button>}
          </div>
        ) : (
          <ul className="list term-list" data-testid="term-list">
            {results.map((t) => {
              const st = termStatus(state.terms && Object.hasOwn(state.terms, t.id) ? state.terms[t.id] : undefined);
              return (
                <li key={t.id}>
                  <Link href={`/terms/${t.id}`} className="lesson-row term-row" data-testid={`term-${t.id}`}>
                    <span className="term-row-main">
                      <strong className="term-row-name">{t.term}</strong>
                      <span className="small muted term-row-def">{firstSentence(t.definition)}</span>
                    </span>
                    {st !== "new" && <span className={`pill ${st === "learned" ? "ok" : ""}`}>{STATUS_LABEL[st]}</span>}
                    <span aria-hidden className="term-row-arrow">›</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Take it with you</h2>
        <CopyMarkdown />
      </section>
    </div>
  );
}
