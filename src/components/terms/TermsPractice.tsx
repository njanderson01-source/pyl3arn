"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../AppProvider";
import { glossary, getTerm, categoryOf } from "@content/glossary";
import { buildSession, gradeTerm, termStats, type TermGrade } from "@/lib/learner/terms";

interface Slot { id: string; retry: boolean }

/**
 * Flashcard session: see the term, try to recall it, tap to reveal, then "Got it" / "Not yet".
 * ~10 cards; missed cards get one second look at the end. Every answer is saved immediately.
 */
export function TermsPractice() {
  const { state, repo } = useApp();
  const [queue, setQueue] = useState<Slot[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [tally, setTally] = useState({ got: 0, not: 0 });
  const answerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);

  // Build the session once, from the state at the moment practice starts.
  const start = () => {
    setQueue(buildSession(repo.getState(), glossary).map((id) => ({ id, retry: false })));
    setIdx(0); setRevealed(false); setTally({ got: 0, not: 0 });
  };
  // eslint-disable-next-line react-hooks/set-state-in-effect -- start the first session on mount (state is loaded by then)
  useEffect(() => { if (queue === null) start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (revealed) answerRef.current?.focus(); }, [revealed]);
  useEffect(() => { if (focusNext.current) { focusNext.current = false; termRef.current?.focus(); } }, [idx]);

  const stats = useMemo(() => termStats(state, glossary), [state]);
  if (queue === null) return <div className="page"><p className="muted" role="status">Preparing your cards…</p></div>;

  const done = idx >= queue.length;
  const slot = queue[idx];
  const t = slot ? getTerm(slot.id) : undefined;

  const grade = (g: TermGrade) => {
    if (!slot) return;
    repo.mutate((d) => { gradeTerm(d, slot.id, g); });
    setTally((x) => ({ ...x, [g]: x[g] + 1 }));
    if (g === "not" && !slot.retry) setQueue((qq) => [...qq!, { id: slot.id, retry: true }]);
    setRevealed(false);
    focusNext.current = true;
    setIdx((i) => i + 1);
  };

  if (queue.length === 0) {
    return (
      <div className="page page-narrow stack practice" data-testid="practice-empty">
        <Link href="/terms" className="back-link">← AI Terms</Link>
        <h1>All caught up</h1>
        <p>No cards are due right now and every term has been started. {stats.nextDueAt ? `Your next card is due ${new Date(stats.nextDueAt).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}.` : ""}</p>
        <Link href="/terms" className="btn primary">Back to AI Terms</Link>
      </div>
    );
  }

  if (done || !t) {
    const more = stats.dueToday + stats.new > 0;
    return (
      <div className="page page-narrow stack practice" data-testid="practice-done">
        <p className="label" style={{ margin: 0 }}>Session finished</p>
        <h1 tabIndex={-1} ref={termRef}>Nice work</h1>
        <p className="terms-sub" data-testid="practice-summary">You answered {tally.got + tally.not} cards: {tally.got} “Got it”, {tally.not} “Not yet”.</p>
        <p className="small muted" data-testid="practice-after">Now: {stats.dueToday} due today · {stats.learning} learning · {stats.learned} learned · {stats.new} not started.</p>
        <div className="row">
          {more && <button type="button" className="btn primary" onClick={start} data-testid="practice-again">Practise 10 more</button>}
          <Link href="/terms" className="btn ghost" data-testid="practice-exit">Back to AI Terms</Link>
        </div>
      </div>
    );
  }

  const cat = categoryOf(t.category);
  return (
    <div className="page page-narrow stack practice" data-testid="practice">
      <div className="row spread">
        <Link href="/terms" className="back-link" data-testid="practice-quit">← Stop</Link>
        <span className="small muted" data-testid="practice-progress">Card {idx + 1} of {queue.length}</span>
      </div>
      <div className="progress" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={idx}><div style={{ width: `${(idx / queue.length) * 100}%` }} /></div>

      <section className="flashcard" aria-labelledby="fc-term" data-testid="flashcard">
        <p className="label" style={{ margin: 0 }}>{cat.title}{slot.retry ? " · second look" : ""}</p>
        <h1 id="fc-term" className="fc-term" tabIndex={-1} ref={termRef} data-testid="fc-term">{t.term}</h1>
        {!revealed ? (
          <>
            <p className="muted">What does it mean? Say it out loud or in your head, then check.</p>
            <button type="button" className="btn primary block fc-btn" onClick={() => setRevealed(true)} data-testid="reveal">Show answer</button>
          </>
        ) : (
          <>
            <div className="fc-answer" ref={answerRef} tabIndex={-1} aria-live="polite" data-testid="fc-answer">
              <p className="term-def">{t.definition}</p>
              <p className="small"><span className="label">Example: </span>{t.example}</p>
            </div>
            <p className="small muted" style={{ marginBottom: 8 }}>Did you remember it?</p>
            <div className="fc-grade">
              <button type="button" className="btn fc-btn" onClick={() => grade("not")} data-testid="grade-not">Not yet</button>
              <button type="button" className="btn primary fc-btn" onClick={() => grade("got")} data-testid="grade-got">Got it</button>
            </div>
          </>
        )}
      </section>
      <p className="small muted">Every answer is saved as you go.</p>
    </div>
  );
}
